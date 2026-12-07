import {
  ApiError,
  FinishReason,
  GoogleGenAI,
  ThinkingLevel,
} from '@google/genai';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { extractionJsonSchema, extractionSchema } from './extraction.schema.js';
import type { AcceptedMimeType, ExtractionResult } from './llm.types.js';
import { EXTRACTION_PROMPT, EXTRACTION_REQUEST } from './prompt.js';

const MAX_OUTPUT_TOKENS = 16_000;
const REQUEST_TIMEOUT_MS = 120_000;
const REQUEST_ATTEMPTS = 3;

const THINKING_LEVELS = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
} as const;

class LlmUnavailableError extends Error {}

@Injectable()
export class LlmService {
  private readonly client: GoogleGenAI | null;
  private readonly model: string;
  private readonly thinkingLevel: ThinkingLevel | undefined;

  constructor(config: ConfigService<Env, true>) {
    const apiKey = config.get('GEMINI_API_KEY', { infer: true });
    this.client = apiKey
      ? new GoogleGenAI({
          apiKey,
          httpOptions: {
            timeout: REQUEST_TIMEOUT_MS,
            retryOptions: { attempts: REQUEST_ATTEMPTS },
          },
        })
      : null;
    this.model = config.get('LLM_MODEL', { infer: true });
    const level = config.get('LLM_THINKING_LEVEL', { infer: true });
    this.thinkingLevel = level ? THINKING_LEVELS[level] : undefined;
  }

  get isConfigured(): boolean {
    return this.client !== null;
  }

  async extract(file: {
    data: Buffer;
    mimeType: AcceptedMimeType;
  }): Promise<ExtractionResult> {
    if (!this.client) {
      throw new LlmUnavailableError('GEMINI_API_KEY is not set');
    }

    const response = await this.client.models
      .generateContent({
        model: this.model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  data: file.data.toString('base64'),
                  mimeType: file.mimeType,
                },
              },
              { text: EXTRACTION_REQUEST },
            ],
          },
        ],
        config: {
          systemInstruction: EXTRACTION_PROMPT,
          responseMimeType: 'application/json',
          responseJsonSchema: extractionJsonSchema,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          ...(this.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: this.thinkingLevel } }
            : {}),
        },
      })
      .catch((error: unknown) => {
        throw error instanceof ApiError
          ? new Error(describeApiError(error))
          : error;
      });

    if (response.candidates?.[0]?.finishReason === FinishReason.MAX_TOKENS) {
      throw new Error('The model ran out of output tokens before finishing');
    }
    const text = response.text;
    if (!text) {
      const blocked = response.promptFeedback?.blockReason;
      throw new Error(
        blocked
          ? `The model declined to read this document (${blocked})`
          : 'The model returned no data',
      );
    }

    const parsed = extractionSchema.safeParse(parseJson(text));
    if (!parsed.success) {
      const [first] = parsed.error.issues;
      throw new Error(
        `The model returned data that does not match the expected structure (${first.path.join('.')}: ${first.message})`,
      );
    }

    const usage = response.usageMetadata;
    return {
      extraction: parsed.data,
      usage: {
        model: this.model,
        inputTokens: usage?.promptTokenCount ?? 0,
        outputTokens:
          (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      },
    };
  }
}

function readApiErrorMessage(raw: string): string | undefined {
  try {
    return (JSON.parse(raw) as { error?: { message?: string } }).error?.message;
  } catch {
    return undefined;
  }
}

function describeApiError(error: ApiError): string {
  if (error.status === 429) {
    return 'The model rate limit was reached (the free tier allows 15 requests a minute). Wait a minute, then use Try again.';
  }
  if (error.status === 503) {
    return 'The model is busy right now. Use Try again in a moment.';
  }
  const message = readApiErrorMessage(error.message) ?? error.message;
  return `The Gemini API returned an error (${error.status}): ${message}`;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The model did not return valid JSON');
  }
}

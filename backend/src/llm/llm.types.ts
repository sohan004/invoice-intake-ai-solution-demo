import type { Extraction } from './extraction.schema.js';

export type AcceptedMimeType = 'application/pdf' | 'image/jpeg' | 'image/png';

export interface LlmUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface ExtractionResult {
  extraction: Extraction;
  usage: LlmUsage;
}

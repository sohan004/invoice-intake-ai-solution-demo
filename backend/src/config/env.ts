import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  LLM_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  LLM_THINKING_LEVEL: z.enum(['minimal', 'low', 'medium', 'high']).optional(),
  ACCOUNTING_API_URL: z.url().default('http://localhost:8080'),
  ACCOUNTING_API_KEY: z
    .string({ error: 'is required' })
    .trim()
    .min(1, 'is required'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const provided = Object.fromEntries(
    Object.entries(config).filter(([, value]) => value !== ''),
  );
  const result = envSchema.safeParse(provided);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return result.data;
}

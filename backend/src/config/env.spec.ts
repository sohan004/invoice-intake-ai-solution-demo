import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv({ ACCOUNTING_API_KEY: 'key' });
    expect(env).toMatchObject({
      PORT: 3100,
      LLM_MODEL: 'gemini-3.5-flash-lite',
      ACCOUNTING_API_URL: 'http://localhost:8080',
    });
    expect(env.GEMINI_API_KEY).toBeUndefined();
  });

  it('treats blank values as unset', () => {
    const env = validateEnv({
      ACCOUNTING_API_KEY: 'key',
      GEMINI_API_KEY: '',
      LLM_MODEL: '',
      PORT: '',
    });
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.LLM_MODEL).toBe('gemini-3.5-flash-lite');
    expect(env.PORT).toBe(3100);
  });

  it('names the missing variable', () => {
    expect(() => validateEnv({})).toThrow(/ACCOUNTING_API_KEY: is required/);
  });

  it('rejects an unknown thinking level', () => {
    expect(() =>
      validateEnv({ ACCOUNTING_API_KEY: 'key', LLM_THINKING_LEVEL: 'extreme' }),
    ).toThrow(/LLM_THINKING_LEVEL/);
  });
});

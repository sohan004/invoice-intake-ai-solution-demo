import { blocksApproval, decide } from './decide.js';
import type { Issue } from './types.js';

const issue = (code: Issue['code'], severity: Issue['severity']): Issue => ({
  code,
  severity,
  message: code,
});

describe('decide', () => {
  it('registers an invoice with no issues', () => {
    expect(decide([])).toBe('register');
  });

  it('sends warnings to review', () => {
    expect(decide([issue('HANDWRITING', 'warning')])).toBe('review');
  });

  it('sends errors to review', () => {
    expect(decide([issue('TOTAL_MISMATCH', 'error')])).toBe('review');
  });

  it('treats a registered duplicate as a duplicate even alongside other issues', () => {
    expect(
      decide([
        issue('HANDWRITING', 'warning'),
        issue('DUPLICATE_INVOICE', 'error'),
      ]),
    ).toBe('duplicate');
  });
});

describe('blocksApproval', () => {
  it('lets a reviewer approve warnings but not errors', () => {
    expect(blocksApproval([issue('HANDWRITING', 'warning')])).toBe(false);
    expect(blocksApproval([issue('TAX_MISMATCH', 'error')])).toBe(true);
  });
});

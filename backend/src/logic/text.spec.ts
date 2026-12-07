import { invoiceKey, normaliseInvoiceNumber, normaliseText } from './text.js';

describe('normaliseText', () => {
  it('converts full-width characters and collapses whitespace', () => {
    expect(normaliseText('　ＡＢＣ　１２３  ')).toBe('ABC 123');
  });
});

describe('normaliseInvoiceNumber', () => {
  it('unifies dash variants', () => {
    expect(normaliseInvoiceNumber('OSK－26‐0112')).toBe('OSK-26-0112');
  });
});

describe('invoiceKey', () => {
  it('ignores case and spacing', () => {
    expect(invoiceKey('P-1', 'inv 001')).toBe(invoiceKey('P-1', 'INV001'));
  });

  it('keeps suppliers apart', () => {
    expect(invoiceKey('P-1', 'A')).not.toBe(invoiceKey('P-2', 'A'));
  });
});

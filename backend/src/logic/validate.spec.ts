import { makeContext, makeDraft } from '../../test/fixtures.js';
import type { InvoiceDraft, RegistryEntry } from './types.js';
import { assessInvoice, signalIssues, validateDraft } from './validate.js';

const codes = (draft: InvoiceDraft, registry: RegistryEntry[] = []) =>
  validateDraft(draft, makeContext(registry)).map((issue) => issue.code);

describe('validateDraft', () => {
  it('accepts a consistent invoice', () => {
    expect(codes(makeDraft())).toEqual([]);
  });

  it('flags a one yen difference in the printed total', () => {
    expect(codes(makeDraft({ totalAmount: 16401 }))).toEqual([
      'TOTAL_MISMATCH',
    ]);
  });

  it('flags a subtotal that differs from the sum of the lines', () => {
    expect(codes(makeDraft({ subtotal: 15100 }))).toContain(
      'SUBTOTAL_MISMATCH',
    );
  });

  it('calculates tax per tax code and rounds each down', () => {
    const base = makeDraft({
      lines: [
        {
          description: 'A',
          quantity: null,
          unit: '式',
          unitPrice: null,
          amount: 95,
          taxCode: 'T10',
        },
        {
          description: 'B',
          quantity: null,
          unit: '式',
          unitPrice: null,
          amount: 95,
          taxCode: 'T08',
        },
      ],
      subtotal: 190,
      taxAmount: 16,
      totalAmount: 206,
    });
    expect(codes(base)).toEqual([]);
    expect(codes({ ...base, taxAmount: 17, totalAmount: 207 })).toEqual([
      'TAX_MISMATCH',
      'TOTAL_MISMATCH',
    ]);
  });

  it('accepts negative discount lines', () => {
    const draft = makeDraft({
      lines: [
        {
          description: 'Service',
          quantity: null,
          unit: '式',
          unitPrice: null,
          amount: 100000,
          taxCode: 'T10',
        },
        {
          description: 'Discount',
          quantity: null,
          unit: '式',
          unitPrice: null,
          amount: -30000,
          taxCode: 'T10',
        },
      ],
      subtotal: 70000,
      taxAmount: 7000,
      totalAmount: 77000,
    });
    expect(codes(draft)).toEqual([]);
  });

  it('flags a due date earlier than the issue date', () => {
    expect(codes(makeDraft({ dueDate: '2026-01-01' }))).toEqual([
      'DUE_BEFORE_ISSUE',
    ]);
  });

  it('flags dates that are not real calendar dates', () => {
    expect(codes(makeDraft({ issueDate: '2026-02-30' }))).toContain(
      'INVALID_DATE',
    );
  });

  it('flags unknown and missing tax codes', () => {
    const draft = makeDraft();
    draft.lines[0].taxCode = 'T99';
    draft.lines[1].taxCode = null;
    expect(codes(draft)).toEqual(
      expect.arrayContaining(['UNKNOWN_TAX_CODE', 'MISSING_TAX_CODE']),
    );
  });

  it('reports the supplier match note when no supplier was found', () => {
    const issues = validateDraft(
      makeDraft({ partnerCode: null }),
      makeContext(),
      'No supplier in the master matches "X"',
    );
    expect(issues[0]).toMatchObject({
      code: 'SUPPLIER_NOT_FOUND',
      severity: 'error',
      message: 'No supplier in the master matches "X"',
    });
  });

  it('rejects fractional quantities and unit prices', () => {
    const draft = makeDraft();
    draft.lines[0].quantity = 2.5;
    draft.lines[0].unitPrice = 1000.5;
    expect(codes(draft).filter((code) => code === 'INVALID_LINE')).toHaveLength(
      2,
    );
  });

  it('warns when quantity times unit price does not equal the amount', () => {
    const draft = makeDraft();
    draft.lines[0].amount = 10500;
    draft.subtotal = 15500;
    draft.taxAmount = 1450;
    draft.totalAmount = 16950;
    expect(codes(draft)).toEqual(['LINE_ARITHMETIC']);
  });

  describe('duplicates', () => {
    const registered: RegistryEntry = {
      partnerCode: 'P-0001',
      invoiceNumber: 'INV-001',
      issueDate: '2026-01-10',
      totalAmount: 16400,
      reference: 'ACC-0001',
    };

    it('blocks an invoice number already registered for the supplier', () => {
      const issues = validateDraft(makeDraft(), makeContext([registered]));
      expect(issues).toEqual([
        expect.objectContaining({
          code: 'DUPLICATE_INVOICE',
          severity: 'error',
        }),
      ]);
    });

    it('matches invoice numbers regardless of width, case and spacing', () => {
      const draft = makeDraft({ invoiceNumber: 'ｉｎｖ－００１' });
      expect(codes(draft, [registered])).toEqual(['DUPLICATE_INVOICE']);
    });

    it('ignores the same number under another supplier', () => {
      expect(
        codes(makeDraft(), [{ ...registered, partnerCode: 'P-0002' }]),
      ).toEqual([]);
    });

    it('warns about a registered invoice with the same date and total under a different number', () => {
      const lookalike: RegistryEntry = {
        ...registered,
        invoiceNumber: 'INV-099',
      };
      expect(codes(makeDraft(), [lookalike])).toEqual(['POSSIBLE_DUPLICATE']);
    });
  });
});

describe('signalIssues', () => {
  it('raises a warning for handwriting next to a key field', () => {
    const issues = signalIssues({
      supplierNote: null,
      handwriting: [{ text: '3/15 changed', target: 'due_date' }],
      uncertainFields: [],
      handwritingAltersInvoice: false,
    });
    expect(issues).toEqual([
      expect.objectContaining({
        code: 'HANDWRITING',
        severity: 'warning',
        message: expect.stringContaining('3/15 changed'),
      }),
    ]);
  });

  it('ignores handwriting that does not touch a key field', () => {
    const issues = signalIssues({
      supplierNote: null,
      handwriting: [{ text: 'received', target: 'other' }],
      uncertainFields: [],
      handwritingAltersInvoice: false,
    });
    expect(issues).toEqual([]);
  });

  it('warns when the model says handwriting changes the invoice, whatever it labelled the marks', () => {
    const issues = signalIssues({
      supplierNote: null,
      handwriting: [{ text: '3/15 に変更', target: 'other' }],
      uncertainFields: [],
      handwritingAltersInvoice: true,
    });
    expect(issues).toEqual([
      expect.objectContaining({
        code: 'HANDWRITING',
        severity: 'warning',
        message: expect.stringContaining('3/15 に変更'),
      }),
    ]);
  });

  it('does not repeat the warning when a mark is already tied to a field', () => {
    const issues = signalIssues({
      supplierNote: null,
      handwriting: [{ text: '3/15', target: 'due_date' }],
      uncertainFields: [],
      handwritingAltersInvoice: true,
    });
    expect(issues).toHaveLength(1);
  });

  it('warns about fields the model could not read reliably', () => {
    const issues = signalIssues({
      supplierNote: null,
      handwriting: [],
      uncertainFields: ['issue_date', 'subtotal'],
      handwritingAltersInvoice: false,
    });
    expect(issues).toEqual([
      expect.objectContaining({ code: 'LOW_CONFIDENCE', severity: 'warning' }),
    ]);
  });
});

describe('assessInvoice', () => {
  it('combines draft checks with source signals', () => {
    const issues = assessInvoice(
      makeDraft({ totalAmount: 16401 }),
      {
        supplierNote: null,
        handwriting: [{ text: 'urgent', target: 'amount' }],
        uncertainFields: [],
        handwritingAltersInvoice: false,
      },
      makeContext(),
    );
    expect(issues.map((issue) => issue.code)).toEqual([
      'TOTAL_MISMATCH',
      'HANDWRITING',
    ]);
  });
});

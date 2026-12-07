import { partners, taxCodes } from '../../test/fixtures.js';
import type { Extraction } from '../llm/extraction.schema.js';
import { buildDraft, DEFAULT_UNIT } from './draft.js';

const reference = { partners, taxCodes };

const extraction = (overrides: Partial<Extraction> = {}): Extraction => ({
  supplier_name: '株式会社サンプル工業',
  supplier_registration_no: 'T0000000000001',
  invoice_number: 'ＩＮＶ－００１',
  issue_date: '令和8年2月5日',
  due_date: '2026/03/31',
  lines: [
    {
      description: '  Part A ',
      quantity: 2,
      unit: '個',
      unit_price: 500,
      amount: 1000,
      tax_rate_percent: 10,
    },
    {
      description: 'Delivery',
      quantity: null,
      unit: null,
      unit_price: null,
      amount: 200,
      tax_rate_percent: 8,
    },
  ],
  subtotal: 1200,
  tax_amount: 116,
  tax_breakdown: [],
  total_amount: 1316,
  handwriting: [],
  handwriting_alters_invoice: false,
  uncertain_fields: [],
  ...overrides,
});

describe('buildDraft', () => {
  it('normalises the extracted values into a draft', () => {
    const { draft, supplier } = buildDraft(extraction(), reference);
    expect(draft).toMatchObject({
      partnerCode: 'P-0001',
      invoiceNumber: 'INV-001',
      issueDate: '2026-02-05',
      dueDate: '2026-03-31',
      subtotal: 1200,
      taxAmount: 116,
      totalAmount: 1316,
    });
    expect(draft.lines[0]).toMatchObject({
      description: 'Part A',
      taxCode: 'T10',
    });
    expect(draft.lines[1]).toMatchObject({ taxCode: 'T08' });
    expect(supplier.matchNote).toBeNull();
  });

  it('adds up the tax when the invoice prints it separately for each rate', () => {
    const { draft } = buildDraft(
      extraction({
        tax_amount: null,
        tax_breakdown: [
          { rate_percent: 10, tax_amount: 100 },
          { rate_percent: 8, tax_amount: 16 },
        ],
      }),
      reference,
    );
    expect(draft.taxAmount).toBe(116);
  });

  it('prefers a printed combined tax figure over the breakdown', () => {
    const { draft } = buildDraft(
      extraction({
        tax_amount: 116,
        tax_breakdown: [{ rate_percent: 10, tax_amount: 100 }],
      }),
      reference,
    );
    expect(draft.taxAmount).toBe(116);
  });

  it('leaves the tax empty when nothing was printed', () => {
    const { draft } = buildDraft(
      extraction({ tax_amount: null, tax_breakdown: [] }),
      reference,
    );
    expect(draft.taxAmount).toBeNull();
  });

  it('fills in a default unit when the invoice does not print one', () => {
    const { draft } = buildDraft(extraction(), reference);
    expect(draft.lines[1].unit).toBe(DEFAULT_UNIT);
  });

  it('leaves the tax code empty for an unknown rate', () => {
    const { draft } = buildDraft(
      extraction({
        lines: [
          {
            description: 'x',
            quantity: null,
            unit: null,
            unit_price: null,
            amount: 1,
            tax_rate_percent: 5,
          },
        ],
      }),
      reference,
    );
    expect(draft.lines[0].taxCode).toBeNull();
  });

  it('leaves unreadable dates empty', () => {
    const { draft } = buildDraft(
      extraction({ issue_date: 'unclear', due_date: null }),
      reference,
    );
    expect(draft.issueDate).toBeNull();
    expect(draft.dueDate).toBeNull();
  });

  it('keeps the supplier unmatched and explains why', () => {
    const { draft, supplier } = buildDraft(
      extraction({
        supplier_name: '架空商事',
        supplier_registration_no: 'T9999999999999',
      }),
      reference,
    );
    expect(draft.partnerCode).toBeNull();
    expect(supplier.matchNote).toContain('T9999999999999');
  });
});

import type { Partner, TaxCode } from '../src/accounting/accounting.types.js';
import type { InvoiceDraft } from '../src/logic/types.js';
import type { ValidationContext } from '../src/logic/validate.js';

export const partners: Partner[] = [
  {
    partner_code: 'P-0001',
    name: '株式会社サンプル工業',
    aliases: ['サンプル工業'],
    registration_no: 'T0000000000001',
  },
  {
    partner_code: 'P-0002',
    name: '有限会社テスト商店',
    aliases: ['テスト商店'],
    registration_no: 'T0000000000002',
  },
];

export const taxCodes: TaxCode[] = [
  { tax_code: 'T10', rate: 0.1, label: 'Consumption tax 10%' },
  { tax_code: 'T08', rate: 0.08, label: 'Consumption tax 8%' },
];

export function makeDraft(overrides: Partial<InvoiceDraft> = {}): InvoiceDraft {
  return {
    partnerCode: 'P-0001',
    invoiceNumber: 'INV-001',
    issueDate: '2026-01-10',
    dueDate: '2026-02-10',
    lines: [
      {
        description: 'Part A',
        quantity: 10,
        unit: '個',
        unitPrice: 1000,
        amount: 10000,
        taxCode: 'T10',
      },
      {
        description: 'Packed lunch',
        quantity: null,
        unit: '式',
        unitPrice: null,
        amount: 5000,
        taxCode: 'T08',
      },
    ],
    subtotal: 15000,
    taxAmount: 1400,
    totalAmount: 16400,
    ...overrides,
  };
}

export function makeContext(
  registry: ValidationContext['registry'] = [],
): ValidationContext {
  return { partners, taxCodes, registry };
}

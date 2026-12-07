import type { TaxCode } from '../accounting/accounting.types.js';

interface TaxableLine {
  amount: number;
  taxCode: string | null;
}

const toPercent = (rate: number) => Math.round(rate * 100);

export function taxCodeForRate(
  percent: number | null,
  taxCodes: TaxCode[],
): string | null {
  if (percent === null) {
    return null;
  }
  const match = taxCodes.find((code) => toPercent(code.rate) === percent);
  return match?.tax_code ?? null;
}

export function calculateTax(
  lines: TaxableLine[],
  taxCodes: TaxCode[],
): { total: number; byCode: Record<string, number> } | null {
  const subtotals = new Map<string, number>();
  for (const line of lines) {
    if (line.taxCode === null) {
      return null;
    }
    subtotals.set(
      line.taxCode,
      (subtotals.get(line.taxCode) ?? 0) + line.amount,
    );
  }

  const byCode: Record<string, number> = {};
  let total = 0;
  for (const [code, subtotal] of subtotals) {
    const taxCode = taxCodes.find((candidate) => candidate.tax_code === code);
    if (!taxCode) {
      return null;
    }
    byCode[code] = Math.floor((subtotal * toPercent(taxCode.rate)) / 100);
    total += byCode[code];
  }
  return { total, byCode };
}

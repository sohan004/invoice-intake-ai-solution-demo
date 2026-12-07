import type { Reference } from '../accounting/accounting.types.js';
import type { Extraction } from '../llm/extraction.schema.js';
import { parseDate } from './dates.js';
import { matchPartner } from './partner-match.js';
import { taxCodeForRate } from './tax.js';
import { normaliseInvoiceNumber, normaliseText } from './text.js';
import type { InvoiceDraft, SupplierInfo } from './types.js';

export const DEFAULT_UNIT = '式';

export function sanitiseDraft(draft: InvoiceDraft): InvoiceDraft {
  const blankToNull = (value: string | null) => value?.trim() || null;
  return {
    ...draft,
    partnerCode: blankToNull(draft.partnerCode),
    invoiceNumber: draft.invoiceNumber
      ? normaliseInvoiceNumber(draft.invoiceNumber) || null
      : null,
    issueDate: blankToNull(draft.issueDate),
    dueDate: blankToNull(draft.dueDate),
    lines: draft.lines.map((line) => ({
      ...line,
      description: normaliseText(line.description),
      unit: normaliseText(line.unit),
      taxCode: blankToNull(line.taxCode),
    })),
  };
}

export function buildDraft(
  extraction: Extraction,
  reference: Reference,
): { draft: InvoiceDraft; supplier: SupplierInfo } {
  const match = matchPartner(
    {
      name: extraction.supplier_name,
      registrationNo: extraction.supplier_registration_no,
    },
    reference.partners,
  );

  const invoiceNumber = extraction.invoice_number
    ? normaliseInvoiceNumber(extraction.invoice_number)
    : '';

  const breakdownTax =
    extraction.tax_breakdown.length > 0
      ? extraction.tax_breakdown.reduce((sum, item) => sum + item.tax_amount, 0)
      : null;

  const draft: InvoiceDraft = {
    partnerCode: match.partnerCode,
    invoiceNumber: invoiceNumber || null,
    issueDate: parseDate(extraction.issue_date),
    dueDate: parseDate(extraction.due_date),
    lines: extraction.lines.map((line) => ({
      description: normaliseText(line.description),
      quantity: line.quantity,
      unit: normaliseText(line.unit ?? '') || DEFAULT_UNIT,
      unitPrice: line.unit_price,
      amount: line.amount,
      taxCode: taxCodeForRate(line.tax_rate_percent, reference.taxCodes),
    })),
    subtotal: extraction.subtotal,
    taxAmount: extraction.tax_amount ?? breakdownTax,
    totalAmount: extraction.total_amount,
  };

  const supplier: SupplierInfo = {
    name: extraction.supplier_name
      ? normaliseText(extraction.supplier_name)
      : null,
    registrationNo: extraction.supplier_registration_no
      ? normaliseText(extraction.supplier_registration_no)
      : null,
    matchNote: match.note,
  };

  return { draft, supplier };
}

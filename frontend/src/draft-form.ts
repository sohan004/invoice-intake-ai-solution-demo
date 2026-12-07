import type { InvoiceDraft } from './types';

export interface EditableLine {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  amount: string;
  taxCode: string;
}

export interface EditableDraft {
  partnerCode: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  lines: EditableLine[];
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
}

type Failure = { error: string };

const text = (value: number | string | null) =>
  value === null ? '' : String(value);

export function toEditable(draft: InvoiceDraft): EditableDraft {
  return {
    partnerCode: text(draft.partnerCode),
    invoiceNumber: text(draft.invoiceNumber),
    issueDate: text(draft.issueDate),
    dueDate: text(draft.dueDate),
    lines: draft.lines.map((line) => ({
      description: line.description,
      quantity: text(line.quantity),
      unit: line.unit,
      unitPrice: text(line.unitPrice),
      amount: text(line.amount),
      taxCode: text(line.taxCode),
    })),
    subtotal: text(draft.subtotal),
    taxAmount: text(draft.taxAmount),
    totalAmount: text(draft.totalAmount),
  };
}

export const emptyLine = (): EditableLine => ({
  description: '',
  quantity: '',
  unit: '',
  unitPrice: '',
  amount: '',
  taxCode: '',
});

function parseOptional(
  raw: string,
  label: string,
): { value: number | null } | Failure {
  const cleaned = raw.replace(/[,\s]/g, '');
  if (cleaned === '') {
    return { value: null };
  }
  const value = Number(cleaned);
  return Number.isFinite(value)
    ? { value }
    : { error: `${label} is not a number` };
}

function parseRequired(
  raw: string,
  label: string,
): { value: number } | Failure {
  const parsed = parseOptional(raw, label);
  if ('error' in parsed) {
    return parsed;
  }
  return parsed.value === null
    ? { error: `${label} is required` }
    : { value: parsed.value };
}

export function fromEditable(
  editable: EditableDraft,
): { value: InvoiceDraft } | Failure {
  const lines: InvoiceDraft['lines'] = [];
  for (const [index, line] of editable.lines.entries()) {
    const row = `Line ${index + 1}`;
    const quantity = parseOptional(line.quantity, `${row} quantity`);
    if ('error' in quantity) {
      return quantity;
    }
    const unitPrice = parseOptional(line.unitPrice, `${row} unit price`);
    if ('error' in unitPrice) {
      return unitPrice;
    }
    const amount = parseRequired(line.amount, `${row} amount`);
    if ('error' in amount) {
      return amount;
    }
    lines.push({
      description: line.description,
      quantity: quantity.value,
      unit: line.unit,
      unitPrice: unitPrice.value,
      amount: amount.value,
      taxCode: line.taxCode || null,
    });
  }

  const subtotal = parseOptional(editable.subtotal, 'Subtotal');
  if ('error' in subtotal) {
    return subtotal;
  }
  const taxAmount = parseOptional(editable.taxAmount, 'Tax amount');
  if ('error' in taxAmount) {
    return taxAmount;
  }
  const totalAmount = parseOptional(editable.totalAmount, 'Total');
  if ('error' in totalAmount) {
    return totalAmount;
  }

  return {
    value: {
      partnerCode: editable.partnerCode || null,
      invoiceNumber: editable.invoiceNumber || null,
      issueDate: editable.issueDate || null,
      dueDate: editable.dueDate || null,
      lines,
      subtotal: subtotal.value,
      taxAmount: taxAmount.value,
      totalAmount: totalAmount.value,
    },
  };
}

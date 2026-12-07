import type { Partner, TaxCode } from '../accounting/accounting.types.js';
import { isIsoDate } from './dates.js';
import { calculateTax } from './tax.js';
import { invoiceKey } from './text.js';
import type {
  InvoiceDraft,
  Issue,
  IssueCode,
  IssueSeverity,
  RegistryEntry,
  SourceSignals,
} from './types.js';

export interface ValidationContext {
  partners: Partner[];
  taxCodes: TaxCode[];
  registry: RegistryEntry[];
}

const yen = (value: number) => `¥${value.toLocaleString('en-US')}`;

const isWhole = (value: number | null): value is number =>
  value !== null && Number.isInteger(value);

export function validateDraft(
  draft: InvoiceDraft,
  context: ValidationContext,
  supplierNote: string | null = null,
): Issue[] {
  const issues: Issue[] = [];
  const report = (
    severity: IssueSeverity,
    code: IssueCode,
    message: string,
    field?: string,
  ) => {
    issues.push({ code, severity, message, field });
  };
  const error = (code: IssueCode, message: string, field?: string) =>
    report('error', code, message, field);
  const warn = (code: IssueCode, message: string, field?: string) =>
    report('warning', code, message, field);

  const partner = context.partners.find(
    (candidate) => candidate.partner_code === draft.partnerCode,
  );
  if (!partner) {
    error(
      'SUPPLIER_NOT_FOUND',
      draft.partnerCode
        ? `Supplier code ${draft.partnerCode} is not in the supplier master`
        : (supplierNote ?? 'No supplier is selected'),
      'partnerCode',
    );
  }

  if (!draft.invoiceNumber) {
    error(
      'MISSING_INVOICE_NUMBER',
      'The invoice number is missing',
      'invoiceNumber',
    );
  }

  for (const [field, label] of [
    ['issueDate', 'issue date'],
    ['dueDate', 'due date'],
  ] as const) {
    const value = draft[field];
    if (!value) {
      error('MISSING_DATE', `The ${label} is missing or not recognised`, field);
    } else if (!isIsoDate(value)) {
      error(
        'INVALID_DATE',
        `The ${label} must be a real date in YYYY-MM-DD format`,
        field,
      );
    }
  }
  if (
    isIsoDate(draft.issueDate) &&
    isIsoDate(draft.dueDate) &&
    draft.dueDate < draft.issueDate
  ) {
    error(
      'DUE_BEFORE_ISSUE',
      `The due date ${draft.dueDate} is earlier than the issue date ${draft.issueDate}`,
      'dueDate',
    );
  }

  if (draft.lines.length === 0) {
    error('NO_LINES', 'The invoice has no line items', 'lines');
  }
  draft.lines.forEach((line, index) => {
    const row = index + 1;
    const field = (name: string) => `lines.${index}.${name}`;
    if (!line.description.trim()) {
      error(
        'INVALID_LINE',
        `Line ${row}: the description is empty`,
        field('description'),
      );
    }
    if (!line.unit.trim()) {
      error('INVALID_LINE', `Line ${row}: the unit is empty`, field('unit'));
    }
    if (!Number.isInteger(line.amount)) {
      error(
        'INVALID_LINE',
        `Line ${row}: the amount must be a whole number of yen`,
        field('amount'),
      );
    }
    if (line.quantity !== null && !Number.isInteger(line.quantity)) {
      error(
        'INVALID_LINE',
        `Line ${row}: the quantity must be a whole number or empty`,
        field('quantity'),
      );
    }
    if (line.unitPrice !== null && !Number.isInteger(line.unitPrice)) {
      error(
        'INVALID_LINE',
        `Line ${row}: the unit price must be a whole number of yen or empty`,
        field('unitPrice'),
      );
    }
    if (line.taxCode === null) {
      error(
        'MISSING_TAX_CODE',
        `Line ${row}: the tax rate could not be determined`,
        field('taxCode'),
      );
    } else if (
      !context.taxCodes.some((code) => code.tax_code === line.taxCode)
    ) {
      error(
        'UNKNOWN_TAX_CODE',
        `Line ${row}: tax code ${line.taxCode} is not recognised`,
        field('taxCode'),
      );
    }
    if (
      line.quantity !== null &&
      line.unitPrice !== null &&
      line.quantity * line.unitPrice !== line.amount
    ) {
      warn(
        'LINE_ARITHMETIC',
        `Line ${row}: ${line.quantity} x ${line.unitPrice} does not equal the amount ${line.amount}`,
        field('amount'),
      );
    }
  });

  for (const [field, label, value] of [
    ['subtotal', 'subtotal', draft.subtotal],
    ['taxAmount', 'tax amount', draft.taxAmount],
    ['totalAmount', 'total', draft.totalAmount],
  ] as const) {
    if (!isWhole(value)) {
      error(
        'MISSING_AMOUNT',
        `The ${label} is missing or not a whole number of yen`,
        field,
      );
    }
  }

  if (
    draft.lines.length > 0 &&
    draft.lines.every((line) => Number.isInteger(line.amount))
  ) {
    const expectedSubtotal = draft.lines.reduce(
      (sum, line) => sum + line.amount,
      0,
    );
    if (isWhole(draft.subtotal) && draft.subtotal !== expectedSubtotal) {
      error(
        'SUBTOTAL_MISMATCH',
        `The printed subtotal ${yen(draft.subtotal)} differs from the sum of the lines ${yen(expectedSubtotal)}`,
        'subtotal',
      );
    }
    const tax = calculateTax(draft.lines, context.taxCodes);
    if (tax) {
      if (isWhole(draft.taxAmount) && draft.taxAmount !== tax.total) {
        error(
          'TAX_MISMATCH',
          `The printed tax ${yen(draft.taxAmount)} differs from the tax calculated per tax code ${yen(tax.total)}`,
          'taxAmount',
        );
      }
      const expectedTotal = expectedSubtotal + tax.total;
      if (isWhole(draft.totalAmount) && draft.totalAmount !== expectedTotal) {
        error(
          'TOTAL_MISMATCH',
          `The printed total ${yen(draft.totalAmount)} differs from the calculated total ${yen(expectedTotal)}`,
          'totalAmount',
        );
      }
    }
  }

  if (partner && draft.invoiceNumber) {
    const key = invoiceKey(partner.partner_code, draft.invoiceNumber);
    const sameNumber = context.registry.filter(
      (entry) => invoiceKey(entry.partnerCode, entry.invoiceNumber) === key,
    );
    const registered = sameNumber[0];
    if (registered) {
      error(
        'DUPLICATE_INVOICE',
        `Invoice ${draft.invoiceNumber} from this supplier is already registered (${registered.reference})`,
        'invoiceNumber',
      );
    } else if (isWhole(draft.totalAmount)) {
      const lookalike = context.registry.find(
        (entry) =>
          entry.partnerCode === partner.partner_code &&
          entry.issueDate === draft.issueDate &&
          entry.totalAmount === draft.totalAmount,
      );
      if (lookalike) {
        warn(
          'POSSIBLE_DUPLICATE',
          `Registered invoice ${lookalike.invoiceNumber} from this supplier has the same issue date and total`,
          'invoiceNumber',
        );
      }
    }
  }

  return issues;
}

export function signalIssues(signals: SourceSignals): Issue[] {
  const issues: Issue[] = [];
  const concerning = signals.handwriting.filter(
    (mark) => mark.target !== 'other',
  );
  if (concerning.length > 0 || signals.handwritingAltersInvoice) {
    const notes = (concerning.length > 0 ? concerning : signals.handwriting)
      .map((mark) => `"${mark.text}"`)
      .join(', ');
    issues.push({
      code: 'HANDWRITING',
      severity: 'warning',
      message: notes
        ? `Handwriting may change the invoice: ${notes}`
        : 'Handwriting may change the invoice',
    });
  }
  if (signals.uncertainFields.length > 0) {
    issues.push({
      code: 'LOW_CONFIDENCE',
      severity: 'warning',
      message: `The model was not confident about: ${signals.uncertainFields.join(', ')}`,
    });
  }
  return issues;
}

export function assessInvoice(
  draft: InvoiceDraft,
  signals: SourceSignals,
  context: ValidationContext,
): Issue[] {
  return [
    ...validateDraft(draft, context, signals.supplierNote),
    ...signalIssues(signals),
  ];
}

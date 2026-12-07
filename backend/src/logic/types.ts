import type { HandwritingTarget } from '../llm/extraction.schema.js';

export interface DraftLine {
  description: string;
  quantity: number | null;
  unit: string;
  unitPrice: number | null;
  amount: number;
  taxCode: string | null;
}

export interface InvoiceDraft {
  partnerCode: string | null;
  invoiceNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  lines: DraftLine[];
  subtotal: number | null;
  taxAmount: number | null;
  totalAmount: number | null;
}

export interface SupplierInfo {
  name: string | null;
  registrationNo: string | null;
  matchNote: string | null;
}

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'SUPPLIER_NOT_FOUND'
  | 'MISSING_INVOICE_NUMBER'
  | 'MISSING_DATE'
  | 'INVALID_DATE'
  | 'DUE_BEFORE_ISSUE'
  | 'NO_LINES'
  | 'INVALID_LINE'
  | 'MISSING_TAX_CODE'
  | 'UNKNOWN_TAX_CODE'
  | 'LINE_ARITHMETIC'
  | 'MISSING_AMOUNT'
  | 'SUBTOTAL_MISMATCH'
  | 'TAX_MISMATCH'
  | 'TOTAL_MISMATCH'
  | 'DUPLICATE_INVOICE'
  | 'POSSIBLE_DUPLICATE'
  | 'HANDWRITING'
  | 'LOW_CONFIDENCE'
  | 'ACCOUNTING_REJECTED';

export interface Issue {
  code: IssueCode;
  severity: IssueSeverity;
  message: string;
  field?: string;
}

export interface SourceSignals {
  supplierNote: string | null;
  handwriting: { text: string; target: HandwritingTarget }[];
  uncertainFields: string[];
  handwritingAltersInvoice: boolean;
}

export interface RegistryEntry {
  partnerCode: string;
  invoiceNumber: string;
  issueDate: string;
  totalAmount: number;
  reference: string;
}

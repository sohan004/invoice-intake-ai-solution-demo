export type InvoiceStatus =
  'registered' | 'needs_review' | 'duplicate' | 'failed' | 'rejected';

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

export interface Issue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  field?: string;
}

export interface SupplierInfo {
  name: string | null;
  registrationNo: string | null;
  matchNote: string | null;
}

export interface Signals {
  supplierNote: string | null;
  handwriting: { text: string; target: string }[];
  uncertainFields: string[];
  handwritingAltersInvoice: boolean;
}

export interface LlmUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface ReadResponse {
  status: 'registered' | 'needs_review' | 'duplicate';
  accountingId: string | null;
  issues: Issue[];
  draft: InvoiceDraft;
  supplier: SupplierInfo;
  signals: Signals;
  usage: LlmUsage;
}

export interface CheckResponse {
  draft: InvoiceDraft;
  issues: Issue[];
}

export interface RegisterResponse {
  status: 'registered' | 'needs_review' | 'duplicate';
  accountingId: string | null;
  issues: Issue[];
  draft: InvoiceDraft;
}

export interface InvoiceEntry {
  id: string;
  version: number;
  file: File;
  previewUrl: string;
  status: InvoiceStatus;
  draft: InvoiceDraft | null;
  supplier: SupplierInfo | null;
  signals: Signals | null;
  issues: Issue[];
  accountingId: string | null;
  usage: LlmUsage | null;
  error: string | null;
}

export interface Partner {
  partner_code: string;
  name: string;
  aliases: string[];
  registration_no: string;
}

export interface TaxCode {
  tax_code: string;
  rate: number;
  label: string;
}

export interface Reference {
  partners: Partner[];
  taxCodes: TaxCode[];
}

export interface Health {
  status: 'ok' | 'degraded';
  accountingApi: 'up' | 'down';
  llm: 'configured' | 'missing_api_key';
}

export interface Progress {
  current: number;
  total: number;
  name: string;
}

export type Activity = 'checking' | 'registering' | 'reading';

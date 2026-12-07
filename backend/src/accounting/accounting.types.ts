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

export interface RegisteredInvoice {
  accounting_id: string;
  partner_code: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  line_count: number;
}

export interface Reference {
  partners: Partner[];
  taxCodes: TaxCode[];
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
}

export type RegisterOutcome =
  | { ok: true; accountingId: string }
  | { ok: false; code: string; message: string };

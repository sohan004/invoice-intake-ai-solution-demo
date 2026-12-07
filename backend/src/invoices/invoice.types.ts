import type { LlmUsage } from '../llm/llm.types.js';
import type {
  InvoiceDraft,
  Issue,
  SourceSignals,
  SupplierInfo,
} from '../logic/types.js';

export type InvoiceStatus = 'registered' | 'needs_review' | 'duplicate';

export interface Outcome {
  status: InvoiceStatus;
  accountingId: string | null;
  issues: Issue[];
}

export interface InvoiceResult extends Outcome {
  draft: InvoiceDraft;
  supplier: SupplierInfo;
  signals: SourceSignals;
  usage: LlmUsage;
}

export interface CheckResult {
  draft: InvoiceDraft;
  issues: Issue[];
}

export interface RegisterResult extends Outcome {
  draft: InvoiceDraft;
}

import { api } from './api';
import type { InvoiceEntry } from './types';

let nextId = 0;

export async function readFile(
  file: File,
  existing?: InvoiceEntry,
): Promise<InvoiceEntry> {
  nextId += 1;
  const base = {
    id: existing?.id ?? `invoice-${nextId}`,
    version: (existing?.version ?? 0) + 1,
    file,
    previewUrl: existing?.previewUrl ?? URL.createObjectURL(file),
  };

  try {
    const result = await api.readInvoice(file);
    return {
      ...base,
      status: result.status,
      draft: result.draft,
      supplier: result.supplier,
      signals: result.signals,
      issues: result.issues,
      accountingId: result.accountingId,
      usage: result.usage,
      error: null,
    };
  } catch (error) {
    return {
      ...base,
      status: 'failed',
      draft: null,
      supplier: null,
      signals: null,
      issues: [],
      accountingId: null,
      usage: null,
      error:
        error instanceof Error ? error.message : 'The file could not be read',
    };
  }
}

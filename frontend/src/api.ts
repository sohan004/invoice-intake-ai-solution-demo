import type {
  CheckResponse,
  Health,
  InvoiceDraft,
  Issue,
  ReadResponse,
  Reference,
  RegisterResponse,
  Signals,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues: Issue[] = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string | string[];
      issues?: Issue[];
    } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : body?.message;
    throw new ApiError(
      message ?? `The request failed (HTTP ${response.status})`,
      response.status,
      body?.issues,
    );
  }
  return (await response.json()) as T;
}

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  health: () => request<Health>('/health'),
  reference: () => request<Reference>('/reference'),
  readInvoice: (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<ReadResponse>('/invoices', { method: 'POST', body });
  },
  checkInvoice: (draft: InvoiceDraft, signals: Signals) =>
    request<CheckResponse>('/invoices/check', post({ draft, signals })),
  registerInvoice: (draft: InvoiceDraft, signals: Signals) =>
    request<RegisterResponse>('/invoices/register', post({ draft, signals })),
};

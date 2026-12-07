import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { InvoiceDraft } from '../logic/types.js';
import type {
  ApiEnvelope,
  Partner,
  Reference,
  RegisteredInvoice,
  RegisterOutcome,
  TaxCode,
} from './accounting.types.js';

const REFERENCE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;
const HEALTH_TIMEOUT_MS = 3_000;

export class AccountingApiError extends Error {}

@Injectable()
export class AccountingService {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private cachedReference: { value: Reference; expiresAt: number } | null =
    null;

  constructor(config: ConfigService<Env, true>) {
    this.baseUrl = config
      .get('ACCOUNTING_API_URL', { infer: true })
      .replace(/\/+$/, '');
    this.apiKey = config.get('ACCOUNTING_API_KEY', { infer: true });
  }

  async isHealthy(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async getReference(): Promise<Reference> {
    if (this.cachedReference && this.cachedReference.expiresAt > Date.now()) {
      return this.cachedReference.value;
    }
    const [partners, taxCodes] = await Promise.all([
      this.read<{ partners: Partner[] }>('/partners'),
      this.read<{ tax_codes: TaxCode[] }>('/tax-codes'),
    ]);
    const value = { partners: partners.partners, taxCodes: taxCodes.tax_codes };
    this.cachedReference = { value, expiresAt: Date.now() + REFERENCE_TTL_MS };
    return value;
  }

  async listInvoices(): Promise<RegisteredInvoice[]> {
    const data = await this.read<{ invoices: RegisteredInvoice[] }>(
      '/invoices',
    );
    return data.invoices;
  }

  async register(draft: InvoiceDraft): Promise<RegisterOutcome> {
    const { status, body } = await this.send(
      'POST',
      '/invoices',
      toPayload(draft),
    );
    if (body.success && body.data) {
      const record = body.data as { accounting_id: string };
      return { ok: true, accountingId: record.accounting_id };
    }
    return {
      ok: false,
      code: body.error?.code ?? 'UNKNOWN',
      message: body.error?.message ?? `Unexpected response (HTTP ${status})`,
    };
  }

  private async read<T>(path: string): Promise<T> {
    const { status, body } = await this.send('GET', path);
    if (!body.success || body.data === null) {
      throw new AccountingApiError(
        body.error?.message ??
          `The accounting API failed on ${path} (HTTP ${status})`,
      );
    }
    return body.data as T;
  }

  private async send(
    method: 'GET' | 'POST',
    path: string,
    payload?: unknown,
  ): Promise<{ status: number; body: ApiEnvelope<unknown> }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'X-API-Key': this.apiKey,
          ...(payload === undefined
            ? {}
            : { 'Content-Type': 'application/json' }),
        },
        body: payload === undefined ? undefined : JSON.stringify(payload),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new AccountingApiError(
        `The accounting API is not reachable at ${this.baseUrl}`,
        { cause: error },
      );
    }

    if (response.status === 401) {
      throw new AccountingApiError(
        'The accounting API rejected the configured API key',
      );
    }

    try {
      return {
        status: response.status,
        body: (await response.json()) as ApiEnvelope<unknown>,
      };
    } catch (error) {
      throw new AccountingApiError(
        `The accounting API returned an unreadable response (HTTP ${response.status})`,
        { cause: error },
      );
    }
  }
}

function toPayload(draft: InvoiceDraft) {
  const {
    partnerCode,
    invoiceNumber,
    issueDate,
    dueDate,
    subtotal,
    taxAmount,
    totalAmount,
  } = draft;
  if (
    !partnerCode ||
    !invoiceNumber ||
    !issueDate ||
    !dueDate ||
    subtotal === null ||
    taxAmount === null ||
    totalAmount === null
  ) {
    throw new Error('The invoice is incomplete and cannot be registered');
  }
  return {
    partner_code: partnerCode,
    invoice_number: invoiceNumber,
    issue_date: issueDate,
    due_date: dueDate,
    currency: 'JPY',
    lines: draft.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unit: line.unit,
      unit_price: line.unitPrice,
      amount: line.amount,
      tax_code: line.taxCode,
    })),
    subtotal,
    tax_amount: taxAmount,
    total_amount: totalAmount,
  };
}

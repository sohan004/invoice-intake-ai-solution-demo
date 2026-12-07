import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AccountingService } from '../accounting/accounting.service.js';
import { LlmService } from '../llm/llm.service.js';
import { blocksApproval, decide } from '../logic/decide.js';
import { buildDraft, sanitiseDraft } from '../logic/draft.js';
import type {
  InvoiceDraft,
  Issue,
  RegistryEntry,
  SourceSignals,
} from '../logic/types.js';
import { assessInvoice } from '../logic/validate.js';
import { detectFileType } from './file-type.js';
import type {
  CheckResult,
  InvoiceResult,
  Outcome,
  RegisterResult,
} from './invoice.types.js';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly llm: LlmService,
    private readonly accounting: AccountingService,
  ) {}

  async read(file: Express.Multer.File | undefined): Promise<InvoiceResult> {
    if (!file) {
      throw new BadRequestException('No file was uploaded');
    }
    const mimeType = detectFileType(file.buffer);
    if (!mimeType) {
      throw new BadRequestException(
        'Only PDF, JPEG and PNG files are accepted',
      );
    }

    try {
      const { extraction, usage } = await this.llm.extract({
        data: file.buffer,
        mimeType,
      });
      const reference = await this.accounting.getReference();
      const { draft, supplier } = buildDraft(extraction, reference);
      const signals: SourceSignals = {
        supplierNote: supplier.matchNote,
        handwriting: extraction.handwriting,
        uncertainFields: extraction.uncertain_fields,
        handwritingAltersInvoice: extraction.handwriting_alters_invoice,
      };

      const issues = await this.assess(draft, signals);
      const decision = decide(issues);
      const outcome: Outcome =
        decision === 'register'
          ? await this.submit(draft, issues)
          : {
              status: decision === 'duplicate' ? 'duplicate' : 'needs_review',
              accountingId: null,
              issues,
            };
      return { ...outcome, draft, supplier, signals, usage };
    } catch (error) {
      throw error instanceof HttpException
        ? error
        : new BadGatewayException(
            error instanceof Error ? error.message : String(error),
          );
    }
  }

  async check(
    input: InvoiceDraft,
    signals: SourceSignals,
  ): Promise<CheckResult> {
    const draft = sanitiseDraft(input);
    return { draft, issues: await this.assess(draft, signals) };
  }

  async register(
    input: InvoiceDraft,
    signals: SourceSignals,
  ): Promise<RegisterResult> {
    const draft = sanitiseDraft(input);
    const issues = await this.assess(draft, signals);

    if (blocksApproval(issues)) {
      throw new UnprocessableEntityException({
        message:
          'The invoice still has errors that must be fixed before it can be registered',
        issues,
      });
    }

    const outcome = await this.submit(draft, issues);
    if (outcome.status === 'needs_review') {
      throw new UnprocessableEntityException({
        message: 'The accounting system rejected the invoice',
        issues: outcome.issues,
      });
    }
    return { ...outcome, draft };
  }

  private async assess(
    draft: InvoiceDraft,
    signals: SourceSignals,
  ): Promise<Issue[]> {
    const [reference, registered] = await Promise.all([
      this.accounting.getReference(),
      this.accounting.listInvoices(),
    ]);
    const registry = registered.map((entry): RegistryEntry => ({
      partnerCode: entry.partner_code,
      invoiceNumber: entry.invoice_number,
      issueDate: entry.issue_date,
      totalAmount: entry.total_amount,
      reference: entry.accounting_id,
    }));
    return assessInvoice(draft, signals, { ...reference, registry });
  }

  private async submit(draft: InvoiceDraft, issues: Issue[]): Promise<Outcome> {
    const outcome = await this.accounting.register(draft);
    if (outcome.ok) {
      return {
        status: 'registered',
        accountingId: outcome.accountingId,
        issues,
      };
    }

    const duplicate = outcome.code === 'DUPLICATE_INVOICE';
    const rejection: Issue = {
      code: duplicate ? 'DUPLICATE_INVOICE' : 'ACCOUNTING_REJECTED',
      severity: 'error',
      message: `${outcome.code}: ${outcome.message}`,
    };
    return {
      status: duplicate ? 'duplicate' : 'needs_review',
      accountingId: null,
      issues: [
        ...issues.filter((issue) => issue.code !== rejection.code),
        rejection,
      ],
    };
  }
}

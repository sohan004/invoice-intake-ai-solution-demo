import { Controller, Get } from '@nestjs/common';
import { AccountingService } from '../accounting/accounting.service.js';
import type { Reference } from '../accounting/accounting.types.js';
import { LlmService } from '../llm/llm.service.js';

@Controller()
export class SystemController {
  constructor(
    private readonly accounting: AccountingService,
    private readonly llm: LlmService,
  ) {}

  @Get('health')
  async health() {
    const accountingApi = await this.accounting.isHealthy();
    return {
      status: accountingApi && this.llm.isConfigured ? 'ok' : 'degraded',
      accountingApi: accountingApi ? 'up' : 'down',
      llm: this.llm.isConfigured ? 'configured' : 'missing_api_key',
    };
  }

  @Get('reference')
  reference(): Promise<Reference> {
    return this.accounting.getReference();
  }
}

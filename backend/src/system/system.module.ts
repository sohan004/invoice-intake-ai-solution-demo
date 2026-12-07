import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module.js';
import { LlmModule } from '../llm/llm.module.js';
import { SystemController } from './system.controller.js';

@Module({
  imports: [AccountingModule, LlmModule],
  controllers: [SystemController],
})
export class SystemModule {}

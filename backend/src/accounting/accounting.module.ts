import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AccountingExceptionFilter } from './accounting-exception.filter.js';
import { AccountingService } from './accounting.service.js';

@Module({
  providers: [
    AccountingService,
    { provide: APP_FILTER, useClass: AccountingExceptionFilter },
  ],
  exports: [AccountingService],
})
export class AccountingModule {}

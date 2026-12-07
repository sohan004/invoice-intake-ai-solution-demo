import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { AccountingApiError } from './accounting.service.js';

@Catch(AccountingApiError)
export class AccountingExceptionFilter implements ExceptionFilter {
  catch(error: AccountingApiError, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.BAD_GATEWAY)
      .json({
        statusCode: HttpStatus.BAD_GATEWAY,
        error: 'Bad Gateway',
        message: error.message,
      });
  }
}

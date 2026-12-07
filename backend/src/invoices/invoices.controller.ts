import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { type DraftRequest, draftRequestSchema } from './invoice.schemas.js';
import type {
  CheckResult,
  InvoiceResult,
  RegisterResult,
} from './invoice.types.js';
import { InvoicesService } from './invoices.service.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES } }),
  )
  read(
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<InvoiceResult> {
    return this.invoices.read(file);
  }

  @Post('check')
  @HttpCode(HttpStatus.OK)
  check(
    @Body(new ZodValidationPipe(draftRequestSchema)) body: DraftRequest,
  ): Promise<CheckResult> {
    return this.invoices.check(body.draft, body.signals);
  }

  @Post('register')
  @HttpCode(HttpStatus.OK)
  register(
    @Body(new ZodValidationPipe(draftRequestSchema)) body: DraftRequest,
  ): Promise<RegisterResult> {
    return this.invoices.register(body.draft, body.signals);
  }
}

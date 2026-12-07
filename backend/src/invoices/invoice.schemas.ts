import { z } from 'zod';
import { handwritingTargets } from '../llm/extraction.schema.js';

const draftSchema = z.object({
  partnerCode: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  issueDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  lines: z
    .array(
      z.object({
        description: z.string(),
        quantity: z.number().nullable(),
        unit: z.string(),
        unitPrice: z.number().nullable(),
        amount: z.number(),
        taxCode: z.string().nullable(),
      }),
    )
    .max(500),
  subtotal: z.number().nullable(),
  taxAmount: z.number().nullable(),
  totalAmount: z.number().nullable(),
});

const signalsSchema = z.object({
  supplierNote: z.string().nullable(),
  handwriting: z
    .array(z.object({ text: z.string(), target: z.enum(handwritingTargets) }))
    .max(50),
  uncertainFields: z.array(z.string()).max(20),
  handwritingAltersInvoice: z.boolean(),
});

export const draftRequestSchema = z.object({
  draft: draftSchema,
  signals: signalsSchema,
});

export type DraftRequest = z.infer<typeof draftRequestSchema>;

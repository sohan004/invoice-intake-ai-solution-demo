import { z } from 'zod';

export const handwritingTargets = [
  'invoice_number',
  'issue_date',
  'due_date',
  'supplier',
  'amount',
  'other',
] as const;

const uncertainFieldNames = [
  'supplier',
  'invoice_number',
  'issue_date',
  'due_date',
  'lines',
  'subtotal',
  'tax_amount',
  'total_amount',
] as const;

export const extractionSchema = z.object({
  supplier_name: z.string().nullable(),
  supplier_registration_no: z.string().nullable(),
  invoice_number: z.string().nullable(),
  issue_date: z.string().nullable(),
  due_date: z.string().nullable(),
  lines: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      unit: z.string().nullable(),
      unit_price: z.number().nullable(),
      amount: z.number(),
      tax_rate_percent: z.number().nullable(),
    }),
  ),
  subtotal: z.number().nullable(),
  tax_amount: z.number().nullable(),
  tax_breakdown: z.array(
    z.object({
      rate_percent: z.number(),
      tax_amount: z.number(),
    }),
  ),
  total_amount: z.number().nullable(),
  handwriting: z.array(
    z.object({
      text: z.string(),
      target: z.enum(handwritingTargets),
    }),
  ),
  handwriting_alters_invoice: z.boolean(),
  uncertain_fields: z.array(z.enum(uncertainFieldNames)),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type HandwritingTarget = (typeof handwritingTargets)[number];

function buildJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(extractionSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

export const extractionJsonSchema = buildJsonSchema();

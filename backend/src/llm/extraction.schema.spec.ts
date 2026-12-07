import { extractionJsonSchema, extractionSchema } from './extraction.schema.js';

const SUPPORTED_KEYWORDS = new Set([
  '$id',
  '$defs',
  '$ref',
  '$anchor',
  'type',
  'format',
  'title',
  'description',
  'enum',
  'items',
  'prefixItems',
  'minItems',
  'maxItems',
  'minimum',
  'maximum',
  'anyOf',
  'oneOf',
  'properties',
  'additionalProperties',
  'required',
  'propertyOrdering',
]);

function unsupportedKeywords(node: unknown, path = 'schema'): string[] {
  if (Array.isArray(node)) {
    return node.flatMap((item, index) =>
      unsupportedKeywords(item, `${path}[${index}]`),
    );
  }
  if (typeof node !== 'object' || node === null) {
    return [];
  }
  return Object.entries(node).flatMap(([key, value]) => {
    if (key === 'properties') {
      return Object.entries(value as Record<string, unknown>).flatMap(
        ([name, child]) => unsupportedKeywords(child, `${path}.${name}`),
      );
    }
    if (!SUPPORTED_KEYWORDS.has(key)) {
      return [`${path}.${key}`];
    }
    return ['items', 'anyOf', 'oneOf', 'prefixItems'].includes(key) ||
      key === 'additionalProperties'
      ? unsupportedKeywords(value, `${path}.${key}`)
      : [];
  });
}

describe('extraction JSON schema', () => {
  it('uses only keywords the model API accepts', () => {
    expect(unsupportedKeywords(extractionJsonSchema)).toEqual([]);
  });

  it('describes every field as required, with nullable values where the invoice may omit them', () => {
    const schema = extractionJsonSchema as {
      required: string[];
      properties: Record<string, { type?: unknown }>;
    };
    expect(schema.required).toEqual(
      expect.arrayContaining(['supplier_name', 'lines', 'handwriting']),
    );
    expect(schema.properties.invoice_number.type).toEqual(['string', 'null']);
    expect(schema.properties.lines.type).toBe('array');
  });
});

describe('extractionSchema', () => {
  it('rejects data with a missing field', () => {
    expect(extractionSchema.safeParse({ supplier_name: 'x' }).success).toBe(
      false,
    );
  });
});

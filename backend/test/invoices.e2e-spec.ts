import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Partner } from '../src/accounting/accounting.types.js';
import type { Extraction } from '../src/llm/extraction.schema.js';
import { LlmService } from '../src/llm/llm.service.js';

const accountingUrl = process.env.ACCOUNTING_API_URL ?? 'http://localhost:8080';
const accountingKey = process.env.ACCOUNTING_API_KEY ?? '';

async function mockApiIsUp(): Promise<boolean> {
  if (!accountingKey) {
    return false;
  }
  try {
    return (await fetch(`${accountingUrl}/health`)).ok;
  } catch {
    return false;
  }
}

const enabled = await mockApiIsUp();
const runId = randomUUID().slice(0, 8);
const seed = Number.parseInt(runId, 16) % 100_000;
const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');

describe.skipIf(!enabled)(
  'invoice intake against the mock accounting API',
  () => {
    let app: INestApplication;
    let partner: Partner;
    let counter = 0;
    const llm = { isConfigured: true, extract: vi.fn() };

    const server = () => app.getHttpServer();

    function extraction(overrides: Partial<Extraction> = {}): Extraction {
      counter += 1;
      const partAmount = 10_000 + seed + counter;
      const subtotal = partAmount + 5000;
      const tax = Math.floor(partAmount / 10) + 400;
      return {
        supplier_name: partner.name,
        supplier_registration_no: partner.registration_no,
        invoice_number: `E2E-${runId}-${counter}`,
        issue_date: '2026/01/10',
        due_date: '2026年2月10日',
        lines: [
          {
            description: 'Part A',
            quantity: null,
            unit: '個',
            unit_price: null,
            amount: partAmount,
            tax_rate_percent: 10,
          },
          {
            description: 'Lunch boxes',
            quantity: null,
            unit: null,
            unit_price: null,
            amount: 5000,
            tax_rate_percent: 8,
          },
        ],
        subtotal,
        tax_amount: tax,
        tax_breakdown: [],
        total_amount: subtotal + tax,
        handwriting: [],
        handwriting_alters_invoice: false,
        uncertain_fields: [],
        ...overrides,
      };
    }

    const usage = { model: 'test-model', inputTokens: 10, outputTokens: 5 };

    function send(file: Buffer = pdf) {
      return request(server()).post('/api/invoices').attach('file', file, {
        filename: 'invoice.pdf',
        contentType: 'application/pdf',
      });
    }

    async function read(canned: Extraction) {
      llm.extract.mockResolvedValueOnce({ extraction: canned, usage });
      const response = await send();
      expect(response.status).toBe(201);
      return response.body;
    }

    beforeAll(async () => {
      const { AppModule } = await import('../src/app.module.js');
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(LlmService)
        .useValue(llm)
        .compile();
      app = moduleRef.createNestApplication({ logger: false });
      app.setGlobalPrefix('api');
      await app.init();

      const reference = await request(server()).get('/api/reference');
      partner = reference.body.partners[0];
    });

    afterAll(async () => {
      await app?.close();
    });

    it('registers a consistent invoice without human involvement', async () => {
      const result = await read(extraction());

      expect(result.status).toBe('registered');
      expect(result.accountingId).toMatch(/^ACC-/);
      expect(result.issues).toEqual([]);
      expect(result.draft.lines[1].unit).toBe('式');
      expect(result.usage).toEqual(usage);
    });

    it('stops a second upload of the same invoice', async () => {
      const first = extraction();
      await read(first);
      const result = await read(first);

      expect(result.status).toBe('duplicate');
      expect(result.accountingId).toBeNull();
      expect(
        result.issues.map((issue: { code: string }) => issue.code),
      ).toContain('DUPLICATE_INVOICE');
    });

    it('holds back a one yen total mismatch and lets the reviewer correct it', async () => {
      const canned = extraction();
      const correctTotal = canned.total_amount as number;
      const result = await read({ ...canned, total_amount: correctTotal + 1 });

      expect(result.status).toBe('needs_review');
      expect(result.issues).toEqual([
        expect.objectContaining({ code: 'TOTAL_MISMATCH', severity: 'error' }),
      ]);

      const blocked = await request(server())
        .post('/api/invoices/register')
        .send({ draft: result.draft, signals: result.signals });
      expect(blocked.status).toBe(422);

      const fixed = { ...result.draft, totalAmount: correctTotal };
      const checked = await request(server())
        .post('/api/invoices/check')
        .send({ draft: fixed, signals: result.signals });
      expect(checked.status).toBe(200);
      expect(checked.body.issues).toEqual([]);

      const registered = await request(server())
        .post('/api/invoices/register')
        .send({ draft: fixed, signals: result.signals });
      expect(registered.status).toBe(200);
      expect(registered.body.status).toBe('registered');
      expect(registered.body.accountingId).toMatch(/^ACC-/);
    });

    it('asks for review when handwriting changes the invoice, and accepts the reviewer approval', async () => {
      const result = await read(
        extraction({
          handwriting: [{ text: 'changed to 3/15', target: 'other' }],
          handwriting_alters_invoice: true,
        }),
      );

      expect(result.status).toBe('needs_review');
      expect(result.issues).toEqual([
        expect.objectContaining({ code: 'HANDWRITING', severity: 'warning' }),
      ]);

      const registered = await request(server())
        .post('/api/invoices/register')
        .send({ draft: result.draft, signals: result.signals });
      expect(registered.body.status).toBe('registered');
    });

    it('does not treat a harmless stamp as a reason to review', async () => {
      const result = await read(
        extraction({ handwriting: [{ text: 'received', target: 'other' }] }),
      );
      expect(result.status).toBe('registered');
    });

    it('lets the reviewer pick the supplier when none could be matched', async () => {
      const result = await read(
        extraction({
          supplier_name: 'Unlisted Trading',
          supplier_registration_no: 'T9999999999999',
        }),
      );

      expect(result.status).toBe('needs_review');
      expect(result.issues[0]).toMatchObject({
        code: 'SUPPLIER_NOT_FOUND',
        severity: 'error',
      });

      const registered = await request(server())
        .post('/api/invoices/register')
        .send({
          draft: { ...result.draft, partnerCode: partner.partner_code },
          signals: result.signals,
        });
      expect(registered.body.status).toBe('registered');
    });

    it('reports a model failure with its message', async () => {
      llm.extract.mockRejectedValueOnce(new Error('model unavailable'));
      const response = await send();
      expect(response.status).toBe(502);
      expect(response.body.message).toBe('model unavailable');
    });

    it('refuses files that are not PDF or images, whatever their name says', async () => {
      const response = await send(Buffer.from('<script>alert(1)</script>'));
      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Only PDF, JPEG and PNG');
    });

    it('rejects an upload request without a file', async () => {
      await request(server()).post('/api/invoices').expect(400);
    });

    it('rejects a malformed review request', async () => {
      await request(server())
        .post('/api/invoices/check')
        .send({ draft: {} })
        .expect(400);
    });
  },
);

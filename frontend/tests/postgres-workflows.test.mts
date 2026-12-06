import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/v1/[...segments]/route';
import { GET as getPdfJob, POST as postPdfJob } from '@/app/api/render-pdf/route';
import { database } from '@/server/db';

const testUrl = process.env.TELAL_TEST_DATABASE_URL;
const origin = 'http://localhost:3000';

test('serverless ledger, dashboard, directories, and invoice retries on PostgreSQL', { skip: !testUrl }, async (t) => {
  const url = new URL(testUrl!);
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Use an isolated local test database');
  process.env.DATABASE_URL = url.href;
  process.env.TELAL_RUNTIME = 'serverless';
  process.env.TELAL_PDF_ORIGIN = '';
  process.env.TELAL_AUTH_SECRET = 'local-ci-secret-for-testing-serverless-routes';
  const db = database();
  t.after(() => db.end());
  const existing = await db.query("SELECT 1 FROM pg_tables WHERE schemaname='public' LIMIT 1");
  assert.equal(existing.rowCount, 0, 'The integration database must be empty');

  for (const file of ['001-legacy-schema.sql', '002-serverless.sql']) {
    await db.query(await readFile(new URL('../db/' + file, import.meta.url), 'utf8'));
  }
  for (const file of ['003-query-indexes.sql', '005-invoice-number-uniqueness.sql']) {
    const sql = await readFile(new URL('../db/' + file, import.meta.url), 'utf8');
    for (const statement of sql.replace(/^--.*$/gm, '').split(';').map((part) => part.trim()).filter(Boolean)) {
      await db.query(statement);
    }
  }
  const email = 'assistant-test@example.test';
  const password = 'synthetic-local-password';
  await db.query("INSERT INTO users (email,name,password_hash,is_active) VALUES ($1,'Audit User',$2,true)",
    [email, await bcrypt.hash(password, 4)]);
  await db.query(`
    INSERT INTO customers (code,full_name) VALUES ('CUS-01','First tenant'), ('CUS-02','Second tenant');
    INSERT INTO properties (code,name,type,listing_type,status,price,area_sqm)
      SELECT 'PROP-'||g,'Property '||g,'Apartment','Rent','Available',100,50 FROM generate_series(1,8) g;
    INSERT INTO rentals (code,property_id,customer_id,monthly_rent,lease_start,lease_end,status)
      VALUES ('RNT-01',1,1,100,current_date-45,current_date+60,'active');
    INSERT INTO transactions (transaction_no,category,type,amount,date,status)
      SELECT 'TXN-'||g, CASE WHEN g=3 THEN 'expense' ELSE 'income' END,'test',g,current_date,
             CASE WHEN g=4 THEN 'cancelled' ELSE 'active' END FROM generate_series(1,5) g;
  `);

  function call(path: string, cookie?: string, body?: object) {
    const segments = path.split('?')[0].slice(1).split('/');
    return (body ? POST : GET)(new NextRequest(origin + '/api/v1' + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin, cookie: cookie ?? '', 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }), { params: Promise.resolve({ segments }) });
  }

  const login = await call('/auth/login', undefined, { email, password });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  const json = async (path: string) => {
    const response = await call(path, cookie);
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };

  await t.test('SQL pagination preserves totals, filters, and export pages', async () => {
    const general = await json('/transactions?page=1&page_size=2');
    assert.equal(general.total, 5);
    assert.equal(general.summary.netBalance, 5);
    assert.deepEqual(general.data.map((row: { id: number }) => row.id), [5, 4]);
    const ledger = await json('/transactions/ledger?page=1&page_size=1&view=income&sort=amount_asc');
    assert.equal(ledger.data.total, 3);
    assert.equal(ledger.data.overview.counts.cancelled, 1);
    assert.equal(ledger.data.items[0].id, 1);
    const firstExport = await json('/transactions/ledger?export=1&page_size=3');
    const nextExport = await json('/transactions/ledger?export=1&page_size=3&before=' + firstExport.data.nextCursor);
    assert.deepEqual([...firstExport.data.items, ...nextExport.data.items].map((row) => row.id), [5, 4, 3, 2, 1]);
    assert.equal(nextExport.data.nextCursor, null);
  });

  await t.test('dashboard caps previews and directories retain global counts', async () => {
    const overview = await json('/dashboard/overview');
    assert.equal(overview.properties.length, 6);
    assert.equal(overview.rentals.length, 1);
    const properties = await json('/properties?status=Available&per_page=2');
    assert.equal(properties.total, 8);
    assert.equal(properties.data.length, 2);
    const directory = await json('/properties/directory?page=2&page_size=2&sort=price_desc');
    assert.deepEqual(directory.data.items.map((row: { id: number }) => row.id), [6, 5]);
    assert.equal(directory.data.overview.available, 8);
    const customers = await json('/customers/directory?page=1&page_size=1&view=overdue_tenant');
    assert.equal(customers.data.total, 1);
    assert.equal(customers.data.overview.all, 2);
    assert.equal(customers.data.items[0].fullName, 'First tenant');
  });

  await t.test('invoice retries preserve the issued number and amounts', async () => {
    const first = await call('/transactions/5/tax-invoice', cookie, { taxRate: 5, discount: 1.005 });
    assert.equal(first.status, 200, await first.clone().text());
    const issued = (await first.json()).data;
    const retry = await call('/transactions/5/tax-invoice', cookie, { taxRate: 20, discount: 0 });
    assert.equal(retry.status, 200);
    const existing = (await retry.json()).data;
    assert.equal(existing.taxInvoiceNo, issued.taxInvoiceNo);
    assert.equal(existing.vatAmount, 0.2);
    assert.equal(existing.netAfterTax, 4.195);
  });

  await t.test('PDF requests fall back to the renderer before the jobs migration', async () => {
    const path = origin + '/api/render-pdf';
    const response = await postPdfJob(new NextRequest(path, {
      method: 'POST', headers: { origin, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'statement', html: '<p>Statement</p>', filename: 'statement.pdf', background: true }),
    }));
    // The fixture deliberately has no renderer. A missing jobs table should reach the renderer's error path.
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, 'Unable to prepare the PDF');
  });

  await t.test('expired PDF jobs are recoverable only with an authenticated session', async () => {
    await db.query(await readFile(new URL('../db/004-pdf-export-jobs.sql', import.meta.url), 'utf8'));
    await db.query(`INSERT INTO pdf_export_jobs (id,user_id,request_hash,status,filename,lease_until)
      VALUES ('49ddb5cf-8383-49f1-b4a7-b54645e3959d',1,'test','rendering','statement.pdf',now() - interval '1 minute')`);
    const path = origin + '/api/render-pdf?job=49ddb5cf-8383-49f1-b4a7-b54645e3959d';
    assert.equal((await getPdfJob(new NextRequest(path))).status, 401);
    const job = await getPdfJob(new NextRequest(path, { headers: { cookie } }));
    assert.equal(job.status, 200);
    assert.equal((await job.json()).status, 'failed');
  });
});

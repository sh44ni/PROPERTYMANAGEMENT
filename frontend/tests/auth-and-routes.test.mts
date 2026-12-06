import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { GET as getAuthMe } from '@/app/api/auth/me/route';
import { GET as getAuthDemo, POST as postAuthDemo } from '@/app/api/auth/demo/route';
import { POST as generateRentalPdf } from '@/app/api/generate-rental-pdf/route';
import { POST as generateSalePdf } from '@/app/api/generate-sale-pdf/route';
import { POST as sendContractEmail } from '@/app/api/send-contract-email/route';
import { POST as sendReminderEmail } from '@/app/api/send-reminder-email/route';
import { resolveChromeExecutable } from '@/lib/pdf/renderPdf';
import { setMockResendSend, setTestCookies, type ResendSendPayload } from './helpers/testEnv';

function makeRequest(url: string, options?: { method?: string; cookies?: Record<string, string>; body?: string }) {
  const headers = new Headers();
  if (options?.cookies) {
    const cookieStr = Object.entries(options.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    if (cookieStr) headers.set('cookie', cookieStr);
  }
  if (options?.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  return new NextRequest(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body,
  });
}

function withMockedBackendMe(okUser: Record<string, unknown> | null, fn: () => Promise<void>): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/auth/me')) {
      if (!okUser) {
        return new Response(JSON.stringify({ detail: 'Not authenticated' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(okUser), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw new Error(`Unexpected fetch in unit test: ${url}`);
  };
  return fn().finally(() => {
    globalThis.fetch = originalFetch;
  });
}

test('middleware rejects unauthenticated and telal_session-only requests and clears stale demo cookies', () => {
  const unauth = middleware(makeRequest('http://localhost:3000/dashboard'));
  assert.equal(unauth.status, 307);
  assert.equal(new URL(unauth.headers.get('location') ?? '').pathname, '/login');

  const forgedSession = middleware(
    makeRequest('http://localhost:3000/properties', {
      cookies: { telal_session: 'Zm9yZ2Vk', telal_is_demo: 'true' },
    })
  );
  assert.equal(forgedSession.status, 307);
  assert.equal(new URL(forgedSession.headers.get('location') ?? '').pathname, '/login');
  assert.equal(forgedSession.cookies.get('telal_session')?.value, '');
  assert.equal(forgedSession.cookies.get('telal_is_demo')?.value, '');

  const authedDashboard = middleware(
    makeRequest('http://localhost:3000/dashboard', { cookies: { access_token: 'signed-jwt' } })
  );
  assert.equal(authedDashboard.headers.get('x-middleware-next'), '1');

  const authedLogin = middleware(
    makeRequest('http://localhost:3000/login', { cookies: { access_token: 'signed-jwt' } })
  );
  assert.equal(authedLogin.status, 307);
  assert.equal(new URL(authedLogin.headers.get('location') ?? '').pathname, '/dashboard');

  assert.equal(middleware(makeRequest('http://localhost:3000/casestudy')).headers.get('x-middleware-next'), '1');
  assert.equal(middleware(makeRequest('http://localhost:3000/api/auth/me')).headers.get('x-middleware-next'), '1');
});

test('serverless legacy files always go through the authenticated storage route', () => {
  const previous = process.env.NEXT_PUBLIC_TELAL_SERVERLESS;
  process.env.NEXT_PUBLIC_TELAL_SERVERLESS = 'true';
  try {
    const result = middleware(makeRequest('http://localhost:3000/uploads/customers/example.jpg'));
    const target = new URL(result.headers.get('x-middleware-rewrite') ?? '');
    assert.equal(target.pathname, '/api/v1/storage/customers/example.jpg');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_TELAL_SERVERLESS;
    else process.env.NEXT_PUBLIC_TELAL_SERVERLESS = previous;
  }
});

test('/api/auth/me rejects telal_session-only and invalid backend tokens, accepts verified user', async () => {
  setTestCookies({ telal_session: 'Zm9yZ2Vk', telal_is_demo: 'true' });
  await withMockedBackendMe({ id: 1, email: 'admin@test.local', name: 'Admin', isActive: true }, async () => {
    const res = await getAuthMe();
    assert.equal(res.status, 401);
  });

  setTestCookies({ access_token: 'bad-jwt' });
  await withMockedBackendMe(null, async () => {
    const res = await getAuthMe();
    assert.equal(res.status, 401);
  });

  setTestCookies({ access_token: 'valid-jwt' });
  await withMockedBackendMe({ id: 1, email: 'admin@test.local', name: 'Admin', isActive: true }, async () => {
    const res = await getAuthMe();
    assert.equal(res.status, 200);
    const data = (await res.json()) as { email: string };
    assert.equal(data.email, 'admin@test.local');
  });

  setTestCookies({});
});

test('/api/auth/demo fails closed (403) by default and activates only when ALLOW_DEMO_MODE=true', async () => {
  const prevDemo = process.env.ALLOW_DEMO_MODE;
  try {
    delete process.env.ALLOW_DEMO_MODE;
    assert.equal((await postAuthDemo()).status, 403);
    assert.equal((await getAuthDemo()).status, 403);

    process.env.ALLOW_DEMO_MODE = 'false';
    assert.equal((await postAuthDemo()).status, 403);

    process.env.ALLOW_DEMO_MODE = 'true';
    const enabled = await postAuthDemo();
    assert.equal(enabled.status, 200);
    assert.ok(enabled.cookies.get('telal_session')?.value);
    assert.equal(enabled.cookies.get('telal_is_demo')?.value, 'true');
  } finally {
    if (prevDemo === undefined) {
      delete process.env.ALLOW_DEMO_MODE;
    } else {
      process.env.ALLOW_DEMO_MODE = prevDemo;
    }
  }
});

test('resolveChromeExecutable respects PUPPETEER_EXECUTABLE_PATH when present', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'telal-chrome-test-'));
  const fakeChrome = path.join(tmpDir, 'chrome-mock');
  fs.writeFileSync(fakeChrome, '');

  const prev = process.env.PUPPETEER_EXECUTABLE_PATH;
  try {
    process.env.PUPPETEER_EXECUTABLE_PATH = fakeChrome;
    assert.equal(resolveChromeExecutable(), fakeChrome);
  } finally {
    if (prev === undefined) {
      delete process.env.PUPPETEER_EXECUTABLE_PATH;
    } else {
      process.env.PUPPETEER_EXECUTABLE_PATH = prev;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PDF and email API routes return 401 when unauthenticated or telal_session-only', async () => {
  const routes = [
    { name: 'generate-rental-pdf', fn: generateRentalPdf, url: 'http://localhost:3000/api/generate-rental-pdf' },
    { name: 'generate-sale-pdf', fn: generateSalePdf, url: 'http://localhost:3000/api/generate-sale-pdf' },
    { name: 'send-contract-email', fn: sendContractEmail, url: 'http://localhost:3000/api/send-contract-email' },
    { name: 'send-reminder-email', fn: sendReminderEmail, url: 'http://localhost:3000/api/send-reminder-email' },
  ];

  await withMockedBackendMe(null, async () => {
    for (const route of routes) {
      const noCookie = await route.fn(makeRequest(route.url, { method: 'POST', body: '{}' }));
      assert.equal(noCookie.status, 401, `${route.name} missing cookie`);

      const demoOnly = await route.fn(
        makeRequest(route.url, {
          method: 'POST',
          cookies: { telal_session: 'Zm9yZ2Vk', telal_is_demo: 'true' },
          body: '{}',
        })
      );
      assert.equal(demoOnly.status, 401, `${route.name} telal_session-only`);

      const badJwt = await route.fn(
        makeRequest(route.url, {
          method: 'POST',
          cookies: { access_token: 'tampered' },
          body: '{}',
        })
      );
      assert.equal(badJwt.status, 401, `${route.name} tampered access_token`);
    }
  });
});

test('send-contract-email and send-reminder-email validate email, base64/size (413), and escape HTML', async () => {
  const prevResendKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 're_test_key';
  const sentPayloads: ResendSendPayload[] = [];
  setMockResendSend(async (payload) => {
    sentPayloads.push(payload);
    return { data: { id: 'mock-msg-1' }, error: null };
  });

  try {
    await withMockedBackendMe({ id: 1, email: 'admin@test.local', name: 'Admin', isActive: true }, async () => {
      // PDF route payload guard
      const badPdfPayload = await generateRentalPdf(
        makeRequest('http://localhost:3000/api/generate-rental-pdf', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({}),
        })
      );
      assert.equal(badPdfPayload.status, 400);

      // send-contract-email: invalid email & header injection rejected
      const badEmail = await sendContractEmail(
        makeRequest('http://localhost:3000/api/send-contract-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            buyerEmail: 'bad-email',
            pdfBase64: Buffer.from('%PDF-1.4').toString('base64'),
          }),
        })
      );
      assert.equal(badEmail.status, 400);

      const injectedEmail = await sendContractEmail(
        makeRequest('http://localhost:3000/api/send-contract-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            buyerEmail: 'user@example.com\r\nBcc:evil@attacker.com',
            pdfBase64: Buffer.from('%PDF-1.4').toString('base64'),
          }),
        })
      );
      assert.equal(injectedEmail.status, 400);

      // send-contract-email: invalid base64 rejected 400
      const badB64 = await sendContractEmail(
        makeRequest('http://localhost:3000/api/send-contract-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            buyerEmail: 'buyer@example.com',
            pdfBase64: '!!!not-valid-base64!!!',
          }),
        })
      );
      assert.equal(badB64.status, 400);

      // send-contract-email: oversized base64 (> 20 MB) rejected 413
      const oversized = await sendContractEmail(
        makeRequest('http://localhost:3000/api/send-contract-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            buyerEmail: 'buyer@example.com',
            pdfBase64: 'A'.repeat(20 * 1024 * 1024 + 4),
          }),
        })
      );
      assert.equal(oversized.status, 413);

      // send-contract-email: valid send escapes XSS & strips CRLF in subject
      const okContract = await sendContractEmail(
        makeRequest('http://localhost:3000/api/send-contract-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            buyerEmail: 'buyer@example.com',
            buyerName: '<script>alert("buyer")</script>',
            contractNumber: 'RNT-1\r\nX-Inject: 1',
            contractType: 'rental',
            totalPrice: 325,
            pdfBase64: `data:application/pdf;base64,${Buffer.from('%PDF-1.4 test').toString('base64')}`,
          }),
        })
      );
      assert.equal(okContract.status, 200);
      assert.equal(sentPayloads.length, 1);
      assert.ok(!sentPayloads[0].html.includes('<script>alert("buyer")</script>'));
      assert.ok(sentPayloads[0].html.includes('&lt;script&gt;alert(&quot;buyer&quot;)&lt;/script&gt;'));
      assert.ok(!/[\r\n]/.test(sentPayloads[0].subject));

      // send-reminder-email: invalid email rejected 400
      const badReminderEmail = await sendReminderEmail(
        makeRequest('http://localhost:3000/api/send-reminder-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({ recipientEmail: 'invalid' }),
        })
      );
      assert.equal(badReminderEmail.status, 400);

      // send-reminder-email: valid send escapes XSS & strips CRLF in subject
      const okReminder = await sendReminderEmail(
        makeRequest('http://localhost:3000/api/send-reminder-email', {
          method: 'POST',
          cookies: { access_token: 'valid' },
          body: JSON.stringify({
            recipientEmail: 'tenant@example.com',
            recipientName: '<img src=x onerror=alert(1)>',
            propertyName: 'Tower\r\n<b>A</b>',
            unitNumber: '<i>101</i>',
            rentalCode: 'RNT-<1>',
            amountDue: 400,
            dueDate: '2026-04-01<script>',
          }),
        })
      );
      assert.equal(okReminder.status, 200);
      assert.equal(sentPayloads.length, 2);
      assert.ok(!sentPayloads[1].html.includes('<img src=x onerror=alert(1)>'));
      assert.ok(!sentPayloads[1].html.includes('<script>'));
      assert.ok(!/[\r\n]/.test(sentPayloads[1].subject));
    });
  } finally {
    setMockResendSend(undefined);
    if (prevResendKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = prevResendKey;
    }
  }
});

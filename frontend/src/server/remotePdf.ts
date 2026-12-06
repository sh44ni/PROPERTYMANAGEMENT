import { createHash, createHmac, randomUUID } from 'node:crypto';
import { database } from './db';
import { serverlessEnabled } from './auth';
import { headObject, readObject, signRead, writePdf } from './storage';

export const pdfKinds = ['rental', 'sale', 'receipt', 'tax-invoice', 'table', 'report', 'statement'] as const;
type PdfKind = typeof pdfKinds[number];
const path = '/api/telal/v1/render';
const maxPdfBytes = 32 * 1024 * 1024;

export function hasRemoteRenderer() {
  return Boolean(process.env.TELAL_PDF_ORIGIN);
}

function sha256(input: string | Uint8Array) {
  return createHash('sha256').update(input).digest('hex');
}

export async function renderAndStorePdf(
  userId: number,
  kind: PdfKind,
  html: string,
  filename: string,
  landscape = false,
) {
  const origin = process.env.TELAL_PDF_ORIGIN;
  const secret = process.env.TELAL_PDF_SECRET;
  if (!origin || !secret || secret.length < 32) throw new Error('Remote PDF renderer is not configured');
  const endpoint = new URL(path, origin);
  if (endpoint.protocol !== 'https:' && process.env.NODE_ENV === 'production') {
    throw new Error('Remote PDF renderer requires HTTPS');
  }
  const body = JSON.stringify({ kind, html, landscape });
  if (Buffer.byteLength(body) > 3 * 1024 * 1024) throw new Error('The PDF input exceeds the supported size');
  const safeFilename = (filename.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 110) || kind) + '.pdf';
  const digest = sha256(body + '\n' + safeFilename);
  const key = 'generated/' + userId + '/' + kind + '/' + digest + '/' + safeFilename;
  if (!await headObject(key)) {
    const timestamp = Date.now().toString();
    const nonce = randomUUID();
    const signature = createHmac('sha256', secret).update('POST\n' + path + '\n' + timestamp + '\n' + nonce + '\n')
      .update(body).digest('hex');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telal-Timestamp': timestamp,
        'X-Telal-Nonce': nonce,
        'X-Telal-Signature': signature,
      },
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(36_000),
    });
    const size = Number(response.headers.get('content-length'));
    if (!response.ok || response.headers.get('content-type') !== 'application/pdf'
      || !size || size > maxPdfBytes) {
      await response.body?.cancel();
      throw new Error('PDF rendering failed. Please try again.');
    }
    const pdf = Buffer.from(await response.arrayBuffer());
    if (pdf.length !== size || pdf.subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('The renderer returned an invalid PDF.');
    }
    await writePdf(key, pdf, safeFilename, sha256(pdf));
  }
  if (serverlessEnabled()) {
    await database().query(
      'INSERT INTO pdf_artifacts (object_key,user_id,kind,filename,payload_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
      [key, userId, kind, safeFilename, digest],
    );
  }
  return { key, filename: safeFilename, url: await signRead(key) };
}

export function generatedPdfAttachment(userId: number, key: string, maxBytes: number) {
  const pattern = /^generated\/([1-9]\d*)\/(?:rental|sale)\/[a-f0-9]{64}\/[a-zA-Z0-9_-]+\.pdf$/;
  const match = pattern.exec(key);
  if (!match || match[1] !== String(userId)) throw new Error('Invalid PDF attachment');
  return readObject(key, maxBytes);
}

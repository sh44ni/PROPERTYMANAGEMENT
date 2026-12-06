import { requestPdfExport, startExport } from '@/lib/exportJobs';

type PdfFile = { key: string; url: string; filename: string };
type Attachment = { pdfKey: string } | { pdfBase64: string };
type Kind = 'rental' | 'sale' | 'receipt' | 'tax-invoice' | 'table' | 'report' | 'statement';

export async function generateContractAttachment(kind: 'rental' | 'sale', contract: unknown): Promise<Attachment> {
  const response = await fetch('/api/generate-' + kind + '-pdf', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contract }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to generate PDF');
  }
  if (response.headers.get('content-type')?.includes('application/json')) {
    return { pdfKey: (await response.json() as PdfFile).key };
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return { pdfBase64: btoa(binary) };
}

export async function downloadPdf(kind: Kind, html: string, filename: string, landscape = false) {
  const pdfName = filename.toLowerCase().endsWith('.pdf') ? filename : filename + '.pdf';
  const payload = { kind, html, filename: pdfName, landscape };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (html.length > 2_800_000 || bytes.length > 3 * 1024 * 1024) {
    return startExport(pdfName, 'PDF', async (progress) => {
      progress('too_large');
      return null;
    });
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return startExport(pdfName, 'PDF', (progress) => requestPdfExport(payload, progress), id);
}

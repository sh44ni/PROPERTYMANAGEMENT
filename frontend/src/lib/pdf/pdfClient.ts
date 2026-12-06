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

export function openStoredPdf(
  popup: Window,
  kind: Kind,
  html: string,
  filename: string,
  options?: { landscape?: boolean; onError?: () => void },
) {
  if (process.env.NEXT_PUBLIC_TELAL_SERVERLESS !== 'true') return false;
  popup.opener = null;
  void (async () => {
    try {
      const response = await fetch('/api/render-pdf', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, html, filename, landscape: options?.landscape }),
      });
      if (!response.ok) throw new Error('PDF generation failed');
      const file = await response.json() as PdfFile;
      if (!popup.closed) popup.location.replace(file.url);
    } catch {
      popup.close();
      if (options?.onError) options.onError();
      else alert(document.documentElement.lang === 'ar' ? 'تعذّر إنشاء ملف PDF.' : 'Unable to generate the PDF.');
    }
  })();
  return true;
}

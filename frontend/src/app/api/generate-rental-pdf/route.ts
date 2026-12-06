import { NextRequest, NextResponse } from 'next/server';
import type { RentalContract } from '@/types';
import { requireAuthenticatedUser } from '@/lib/apiAuth';
import { buildRentalHTML } from '@/lib/pdf/contractTemplates';
import { hasRemoteRenderer, renderAndStorePdf } from '@/server/remotePdf';
import { requireSameOrigin } from '@/server/http';

export const maxDuration = 55;

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const body: unknown = await request.json().catch(() => null);
    const contract =
      body && typeof body === 'object' && !Array.isArray(body)
        ? (body as { contract?: unknown }).contract
        : null;

    if (!contract || typeof contract !== 'object' || Array.isArray(contract)) {
      return NextResponse.json({ error: 'Contract data is required' }, { status: 400 });
    }

    const rental = contract as RentalContract;
    const html = buildRentalHTML(rental);
    const safeNo = String(rental.contractNumber || 'contract').replace(/[^a-zA-Z0-9_-]/g, '_');

    requireSameOrigin(request);
    if (process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' || hasRemoteRenderer()) {
      const stored = await renderAndStorePdf(auth.user.id, 'rental', html, 'contract-' + safeNo + '.pdf');
      return NextResponse.json(stored, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const { renderHtmlToPdf } = await import('@/lib/pdf/renderPdf');
    const pdfBuffer = await renderHtmlToPdf(html);
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="contract-${safeNo}.pdf"`,
      },
    });
  } catch (error) {
    console.error('PDF generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate PDF' },
      { status: 500 }
    );
  }
}

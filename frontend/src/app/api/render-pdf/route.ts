import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/apiAuth';
import { renderAndStorePdf } from '@/server/remotePdf';
import { errorResponse, requireSameOrigin } from '@/server/http';

export const runtime = 'nodejs';
export const maxDuration = 55;

const pdfRequest = z.object({
  kind: z.enum(['rental', 'sale', 'receipt', 'tax-invoice', 'table', 'report', 'statement']),
  html: z.string().min(1).max(2_800_000),
  filename: z.string().min(1).max(120),
  landscape: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;
  try {
    requireSameOrigin(request);
    const input = pdfRequest.safeParse(await request.json().catch(() => null));
    if (!input.success) return NextResponse.json({ error: 'Invalid PDF request' }, { status: 400 });
    const { kind, html, filename, landscape } = input.data;
    const result = await renderAndStorePdf(auth.user.id, kind, html, filename, landscape);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof Error && error.name === 'Error') {
      return NextResponse.json({ error: 'Unable to prepare the PDF' }, { status: 502 });
    }
    return errorResponse(error);
  }
}

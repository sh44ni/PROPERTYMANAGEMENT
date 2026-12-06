import { createHash, randomUUID } from 'node:crypto';
import { after, NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/apiAuth';
import { renderAndStorePdf } from '@/server/remotePdf';
import { errorResponse, requireSameOrigin } from '@/server/http';
import { database } from '@/server/db';
import { signRead } from '@/server/storage';
import { serverlessEnabled } from '@/server/auth';

export const runtime = 'nodejs';
export const maxDuration = 55;

const pdfRequest = z.object({
  kind: z.enum(['rental', 'sale', 'receipt', 'tax-invoice', 'table', 'report', 'statement']),
  html: z.string().min(1).max(2_800_000),
  filename: z.string().min(1).max(120),
  landscape: z.boolean().optional(),
  background: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;
  try {
    requireSameOrigin(request);
    const input = pdfRequest.safeParse(await request.json().catch(() => null));
    if (!input.success) return NextResponse.json({ error: 'Invalid PDF request' }, { status: 400 });
    const { kind, html, filename, landscape, background } = input.data;
    if (background && serverlessEnabled()) {
      try {
        return await startExport(auth.user.id, input.data);
      } catch (error) {
        if (!exportJobsUnavailable(error)) throw error;
      }
    }
    const result = await renderAndStorePdf(auth.user.id, kind, html, filename, landscape);
    const url = background ? await signRead(result.key, result.filename) : result.url;
    return NextResponse.json({ ...result, url }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.name === 'Error') {
      return NextResponse.json({ error: 'Unable to prepare the PDF' }, { status: 502 });
    }
    return errorResponse(error);
  }
}

const privateHeaders = { 'Cache-Control': 'private, no-store' };
function exportJobsUnavailable(error: unknown) {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  return error.code === '42P01' || error.code === '42501';
}

const publicJob = "id, filename, CASE WHEN status='rendering' AND lease_until < now() THEN 'failed' ELSE status END AS status";
type PdfJob = { id: string; filename: string; status: 'rendering' | 'ready' | 'failed' };

async function startExport(userId: number, { kind, html, filename, landscape }: z.infer<typeof pdfRequest>) {
  const digest = createHash('sha256').update(JSON.stringify([kind, html, filename, landscape ?? false])).digest('hex');
  const db = database();
  const { rows: claimed } = await db.query<PdfJob & { attempt: number }>(
    "INSERT INTO pdf_export_jobs (id, user_id, request_hash, status, filename, lease_until)"
    + " VALUES ($1,$2,$3,'rendering',$4,now() + interval '55 seconds')"
    + " ON CONFLICT (user_id, request_hash) DO UPDATE SET status='rendering',"
    + " attempt=pdf_export_jobs.attempt+1, lease_until=excluded.lease_until, updated_at=now()"
    + " WHERE pdf_export_jobs.status='failed' OR (pdf_export_jobs.status='rendering' AND pdf_export_jobs.lease_until < now())"
    + ' RETURNING id, filename, status, attempt',
    [randomUUID(), userId, digest, filename],
  );
  const job = claimed[0];
  if (job) {
    after(async () => {
      try {
        const result = await renderAndStorePdf(userId, kind, html, filename, landscape);
        await db.query("UPDATE pdf_export_jobs SET status='ready', object_key=$3, filename=$4, updated_at=now()"
          + ' WHERE id=$1 AND attempt=$2', [job.id, job.attempt, result.key, result.filename]);
      } catch {
        await db.query("UPDATE pdf_export_jobs SET status='failed', updated_at=now() WHERE id=$1 AND attempt=$2",
          [job.id, job.attempt]);
        console.error('PDF export failed', job.id, kind);
      }
    });
    return NextResponse.json({ id: job.id, filename: job.filename, status: job.status }, { status: 202, headers: privateHeaders });
  }
  const { rows } = await db.query<PdfJob>('SELECT ' + publicJob + ' FROM pdf_export_jobs WHERE user_id=$1 AND request_hash=$2',
    [userId, digest]);
  return NextResponse.json(rows[0], { headers: privateHeaders });
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;
  const id = request.nextUrl.searchParams.get('job');
  if (!serverlessEnabled() || !id || !z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Export not found' }, { status: 404, headers: privateHeaders });
  }
  try {
    const { rows } = await database().query<PdfJob & { object_key: string | null }>(
      'SELECT ' + publicJob + ', object_key FROM pdf_export_jobs WHERE id=$1 AND user_id=$2', [id, auth.user.id],
    );
    const job = rows[0];
    if (!job) return NextResponse.json({ error: 'Export not found' }, { status: 404, headers: privateHeaders });
    if (request.nextUrl.searchParams.has('download')) {
      if (job.status !== 'ready' || !job.object_key) {
        return NextResponse.json({ error: 'Export is not ready' }, { status: 409, headers: privateHeaders });
      }
      return NextResponse.redirect(await signRead(job.object_key, job.filename), { headers: privateHeaders });
    }
    return NextResponse.json({ id: job.id, filename: job.filename, status: job.status }, { headers: privateHeaders });
  } catch (error) {
    if (exportJobsUnavailable(error)) {
      return NextResponse.json({ error: 'Export not found' }, { status: 404, headers: privateHeaders });
    }
    return errorResponse(error);
  }
}

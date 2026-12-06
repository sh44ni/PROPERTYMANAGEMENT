import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export class ApiError extends Error {
  constructor(readonly status: number, detail: string) {
    super(detail);
  }
}

export function data(value: unknown, status = 200) {
  return NextResponse.json({ data: value }, { status });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }
  const code = typeof error === 'object' && error && 'code' in error ? error.code : undefined;
  if (code === '23503' || code === '23505') {
    return NextResponse.json({ detail: 'This record conflicts with existing data' }, { status: 409 });
  }
  if (code === '22P02' || code === '22001' || code === '23502' || code === '23514'
      || code === '22007' || code === '22008') {
    return NextResponse.json({ detail: 'The request contains an invalid field' }, { status: 422 });
  }
  console.error('Telal API request failed', code ?? (error instanceof Error ? error.name : 'UnknownError'));
  return NextResponse.json({ detail: 'Request failed' }, { status: 500 });
}

export async function bodyObject(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Invalid JSON request body');
  return body;
}

export function requireSameOrigin(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') fail(403, 'Invalid request origin');
  const origin = request.headers.get('origin');
  if (!origin) return;
  const configured = process.env.TELAL_ORIGIN;
  if (origin !== request.nextUrl.origin && (!configured || origin !== new URL(configured).origin)) {
    fail(403, 'Invalid request origin');
  }
}

export function intId(value: string | undefined | null, description = 'ID') {
  if (!value || !/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    fail(422, 'Invalid ' + description);
  }
  return Number(value);
}

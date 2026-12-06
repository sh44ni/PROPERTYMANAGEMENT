import type { NextRequest } from 'next/server';
import { loginV1, serverlessEnabled } from '@/server/auth';
import { errorResponse } from '@/server/http';
import { NextResponse } from 'next/server';
import { getBackendUrl, isSecureCookieEnv } from '@/lib/apiAuth';

export async function POST(request: NextRequest) {
  if (serverlessEnabled()) {
    try { return await loginV1(request); } catch (error) { return errorResponse(error); }
  }
  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ detail: 'Invalid request body' }, { status: 400 });
    }

    const backendUrl = getBackendUrl();
    const res = await fetch(`${backendUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return NextResponse.json(
        { detail: data.detail || 'Invalid email or password' },
        { status: res.status }
      );
    }

    const response = NextResponse.json(data);
    const secureCookie = isSecureCookieEnv();

    // Forward HttpOnly access_token and refresh_token from backend Set-Cookie headers
    const setCookieHeaders = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const cookieStr of setCookieHeaders) {
      const match = cookieStr.match(/^([^=]+)=([^;]+)/);
      if (match) {
        const [, name, value] = match;
        const maxAgeMatch = cookieStr.match(/Max-Age=([^;]+)/i);
        const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : undefined;
        response.cookies.set(name.trim(), value.trim(), {
          httpOnly: true,
          secure: secureCookie,
          sameSite: 'lax',
          maxAge: Number.isFinite(maxAge) ? maxAge : undefined,
          path: '/',
        });
      }
    }

    // Store display metadata cookie alongside verified access_token (never trusted for auth)
    if (data.user) {
      const payload = Buffer.from(JSON.stringify(data.user)).toString('base64');
      response.cookies.set('telal_session', payload, {
        httpOnly: true,
        secure: secureCookie,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });
    }

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server connection failed';
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

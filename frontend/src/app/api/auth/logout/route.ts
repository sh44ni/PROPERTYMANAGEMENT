import { logoutV1, serverlessEnabled } from '@/server/auth';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendUrl, isSecureCookieEnv } from '@/lib/apiAuth';

export async function POST() {
  if (serverlessEnabled()) return logoutV1();
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('access_token')?.value;

  try {
    const backendUrl = getBackendUrl();
    await fetch(`${backendUrl}/auth/logout`, {
      method: 'POST',
      headers: accessToken ? { Cookie: `access_token=${accessToken}` } : {},
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // ignore backend error while clearing client cookies
  }

  const response = NextResponse.json({ ok: true });
  const secureCookie = isSecureCookieEnv();
  const expiredOpts = {
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax' as const,
    expires: new Date(0),
    path: '/',
  };

  response.cookies.set('telal_session', '', expiredOpts);
  response.cookies.set('access_token', '', expiredOpts);
  response.cookies.set('refresh_token', '', expiredOpts);
  response.cookies.set('telal_is_demo', '', {
    ...expiredOpts,
    httpOnly: false,
  });

  return response;
}

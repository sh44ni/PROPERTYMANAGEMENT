import { getServerlessUser, serverlessEnabled } from '@/server/auth';
import { NextRequest, NextResponse } from 'next/server';

export interface AuthenticatedUser {
  id: number;
  email: string;
  name: string;
  role?: string;
  isDemo?: boolean;
  isActive: boolean;
  createdAt?: string;
}

export function getBackendUrl(): string {
  const envUrl = process.env.BACKEND_INTERNAL_URL || '';
  if (envUrl && envUrl.startsWith('http')) {
    if (envUrl.endsWith('/api/v1')) return envUrl;
    return `${envUrl.replace(/\/$/, '')}/api/v1`;
  }
  return 'http://127.0.0.1:8002/api/v1';
}

export function isSecureCookieEnv(): boolean {
  if (process.env.COOKIE_SECURE !== undefined) {
    return process.env.COOKIE_SECURE === 'true';
  }
  return process.env.NODE_ENV === 'production';
}

export async function fetchAuthenticatedUser(
  accessToken: string | undefined | null
): Promise<AuthenticatedUser | null> {
  if (!accessToken) return null;
  try {
    if (serverlessEnabled()) return await getServerlessUser(accessToken);
    const res = await fetch(`${getBackendUrl()}/auth/me`, {
      headers: {
        Cookie: `access_token=${accessToken}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;

    const user: unknown = await res.json();
    if (!user || typeof user !== 'object' || typeof (user as AuthenticatedUser).id !== 'number') {
      return null;
    }
    return user as AuthenticatedUser;
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(
  request: NextRequest
): Promise<{ user: AuthenticatedUser } | NextResponse> {
  const accessToken = request.cookies.get('access_token')?.value;
  const user = await fetchAuthenticatedUser(accessToken);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return { user };
}

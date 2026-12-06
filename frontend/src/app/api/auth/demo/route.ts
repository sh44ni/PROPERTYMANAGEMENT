import { NextResponse } from 'next/server';
import { isSecureCookieEnv } from '@/lib/apiAuth';

export async function POST() {
  if (process.env.ALLOW_DEMO_MODE !== 'true') {
    return NextResponse.json(
      { error: 'Demo mode is disabled in this environment' },
      { status: 403 }
    );
  }

  const demoUser = {
    id: 999,
    fullName: 'Guest Evaluator / زائر تجريبي',
    email: 'demo@telalalbidaya.cloud',
    role: 'demo',
    isDemo: true,
    createdAt: new Date().toISOString(),
  };

  const payload = Buffer.from(JSON.stringify(demoUser)).toString('base64');
  const response = NextResponse.json({
    success: true,
    user: demoUser,
    redirect: '/dashboard',
    message: 'Demo session activated successfully / تم تفعيل جلسة العرض التجريبي بنجاح',
  });

  const secureCookie = isSecureCookieEnv();
  response.cookies.set('telal_session', payload, {
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24,
    path: '/',
  });

  response.cookies.set('telal_is_demo', 'true', {
    httpOnly: false,
    secure: secureCookie,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24,
    path: '/',
  });

  return response;
}

export async function GET() {
  return POST();
}

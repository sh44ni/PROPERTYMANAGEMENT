import { NextRequest, NextResponse } from 'next/server';

const AUTH_ONLY_PUBLIC_ROUTES = ['/login', '/forgot-password', '/reset-password'];
const OPEN_LANDING_ROUTES = ['/casestudy'];

export function middleware(request: NextRequest) {
  const accessToken = request.cookies.get('access_token')?.value;
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/uploads/')) {
    if (process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true') {
      const privateUrl = request.nextUrl.clone();
      privateUrl.pathname = '/api/v1/storage/' + pathname.slice('/uploads/'.length);
      return NextResponse.rewrite(privateUrl);
    }
    if (/\.(?:svg|png|jpg|jpeg|webp|ico)$/i.test(pathname)) return NextResponse.next();
  }

  // Skip API routes (Next route handlers enforce requireAuthenticatedUser)
  if (pathname.startsWith('/api/')) return NextResponse.next();

  // Open routes (like case study) accessible to both authenticated and unauthenticated users
  if (OPEN_LANDING_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))) {
    return NextResponse.next();
  }

  const isAuthOnlyPublic = AUTH_ONLY_PUBLIC_ROUTES.some((r) => pathname.startsWith(r));

  // Require signed backend access_token cookie; never trust unsigned telal_session alone
  const canRefresh = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' && request.cookies.has('refresh_token');
  if (!accessToken && !canRefresh && !isAuthOnlyPublic) {
    const response = NextResponse.redirect(new URL('/login', request.url));
    if (request.cookies.has('telal_session')) {
      response.cookies.delete('telal_session');
    }
    if (request.cookies.has('telal_is_demo')) {
      response.cookies.delete('telal_is_demo');
    }
    return response;
  }

  // If logged in and visiting login/forgot/reset page, redirect to dashboard
  if (accessToken && isAuthOnlyPublic) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/uploads/:path*',
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, favicon.svg
     * - public files with extensions (.svg, .png, .jpg, .jpeg, .webp, .ico)
     */
    '/((?!api(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)',
  ],
};

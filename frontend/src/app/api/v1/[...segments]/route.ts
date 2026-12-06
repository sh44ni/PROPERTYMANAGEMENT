import type { NextRequest } from 'next/server';
import { dashboardRoute, reportsRoute } from '@/server/analytics';
import { authRoute, getServerlessUser, serverlessEnabled } from '@/server/auth';
import { estateRoute, rentalRoute } from '@/server/estate';
import { contractRoute, transactionRoute } from '@/server/finance';
import { errorResponse, fail, intId, requireSameOrigin } from '@/server/http';
import { documentsRoute, legacyUpload, storageRoute } from '@/server/uploads';
import { POST as sendContractEmail } from '@/app/api/send-contract-email/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ segments: string[] }> };

async function handle(request: NextRequest, context: RouteContext) {
  try {
    if (!serverlessEnabled()) fail(404, 'API route not found');
    const [section, ...args] = (await context.params).segments;
    if (section === 'auth') {
      if (args.length !== 1) fail(404, 'API route not found');
      const response = await authRoute(request, args[0]);
      if (response) return response;
      fail(404, 'API route not found');
    }

    const authStart = performance.now();
    const user = await getServerlessUser(request.cookies.get('access_token')?.value);
    const authMs = performance.now() - authStart;
    if (!user) fail(401, 'Not authenticated');
    if (request.method !== 'GET' && request.method !== 'HEAD') requireSameOrigin(request);
    const routeStart = performance.now();
    let response;
    switch (section) {
      case 'projects':
        response = args[1] === 'documents'
          ? request.method === 'POST' && args.length === 2
            ? await legacyUpload(request, '/projects/' + intId(args[0]) + '/documents', user.id)
            : await documentsRoute(request, args.slice(2), intId(args[0]))
          : await estateRoute(request, section, args);
        break;
      case 'customers':
      case 'properties':
      case 'owners':
        response = await estateRoute(request, section, args);
        break;
      case 'rentals':
        response = await rentalRoute(request, args);
        break;
      case 'contracts':
        response = args.length === 1 && args[0] === 'send-email' && request.method === 'POST'
          ? await sendContractEmail(request)
          : args.length === 3 && args[0] === 'sale' && args[2] === 'attachments' && request.method === 'POST'
            ? await legacyUpload(request, '/contracts/sale/' + intId(args[1]) + '/attachments', user.id, 200)
            : await contractRoute(request, args);
        break;
      case 'transactions':
        response = await transactionRoute(request, args);
        break;
      case 'documents':
        response = request.method === 'POST' && !args.length
          ? await legacyUpload(request, '/documents', user.id)
          : await documentsRoute(request, args);
        break;
      case 'storage':
        response = await storageRoute(request, args, user.id);
        break;
      case 'reports':
        response = await reportsRoute(request, args);
        break;
      case 'dashboard':
        response = await dashboardRoute(request, args);
        break;
    }
    if (!response) fail(404, 'API route not found');
    const routeMs = performance.now() - routeStart;
    response.headers.set('Server-Timing', 'auth;dur=' + authMs.toFixed(1) + ', route;dur=' + routeMs.toFixed(1));
    if (routeMs + authMs > 1_000) {
      console.warn('Slow Telal API request', { section, method: request.method, authMs: Math.round(authMs), routeMs: Math.round(routeMs) });
    }
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;

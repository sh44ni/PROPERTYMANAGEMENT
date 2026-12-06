import type { NextConfig } from 'next';

const serverless = process.env.TELAL_RUNTIME === 'serverless' || Boolean(process.env.VERCEL);
const rawBackend = process.env.BACKEND_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || '';
const backendHost = rawBackend.startsWith('http')
  ? rawBackend.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '')
  : 'http://127.0.0.1:8002';

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_TELAL_SERVERLESS: String(serverless) },
  outputFileTracingExcludes: { '*': ['./public/uploads/**', './tmp/**', './**/*.db*', './**/*.sqlite*'] },
  async rewrites() {
    if (serverless) return [];
    return { beforeFiles: [
      {
        source: '/api/v1/:path*',
        destination: `${backendHost}/api/v1/:path*`,
      },
    ], afterFiles: [], fallback: [] };
  },
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: '**',
      },
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;

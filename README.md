# Telal Property Management

This repository contains the Next.js admin app and the temporary public landing page. They deploy as two Vercel projects.

| Hostname | Vercel project root |
| --- | --- |
| `system.telalalbidaya.com` | `frontend` |
| `telalalbidaya.com` | `domain-placeholder` |

The admin uses Neon PostgreSQL for its records and private Cloudflare R2 for uploads and generated PDFs. A signed server-to-server call sends Telal PDF render requests to the Projekts Control service.

See the [deployment notes](frontend/README.md#production-domains) and [environment variable example](frontend/.env.serverless.example). The placeholder is static and needs no environment variables.

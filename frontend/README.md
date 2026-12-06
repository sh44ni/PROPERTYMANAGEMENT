This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Vercel, Neon, R2, and Projekts

Set Vercel’s project root to `frontend` and use Node 22. Vercel selects the serverless API automatically. Set `TELAL_RUNTIME=serverless` for a local rehearsal. Use the variable names in [.env.serverless.example](.env.serverless.example). The local legacy runtime still forwards to FastAPI for comparison before cutover. Set TELAL_BUSINESS_TIME_ZONE to the live app's business time zone when it differs from UTC.

- Use a pooled Neon connection and a limited database role for `DATABASE_URL`. Use a direct owner connection for `DATABASE_URL_DIRECT` in the import shell only.
- Use the account-level R2 HTTPS S3 endpoint and a bucket-scoped Object Read & Write key. Keep `telal-albidaya-files` private. Configure R2 CORS for the exact Telal origin with `PUT`, `GET`, and `HEAD` and the upload headers `Content-Type`, `Content-Disposition`, and `If-None-Match`. Rehearse with a separate private bucket.
- Set `TELAL_PDF_ORIGIN` to the Projekts Control origin. Configure the same `TELAL_PDF_SECRET` on Vercel and its dedicated renderer. Test all seven document types on Linux before cutover.
- Keep the SQLite snapshot and both upload archives outside the deployment root. Capture the active database using SQLite online backup. Run `node scripts/import-sqlite.mjs <snapshot>` against an empty rehearsal database. The import is transactional, verifies row counts and financial totals, and advances ID sequences.
- Run `node scripts/copy-upload-tree.mjs <snapshot> <backend-uploads> <frontend-uploads>` to inventory without contacting R2. Investigate unresolved references before copying. Add `--copy` to upload and verify SHA-256 by reading the objects back. Conflicting copies from the frontend are retained under `legacy-frontend/`. Use `--replace-changed` only during the final frozen migration before the application accepts writes.
- Keep the Vercel preview protected. Rehearse login, signed uploads and downloads, report totals, PDFs, and email with a test recipient. Freeze Telal VPS writes for the final database snapshot and file sync, import into an empty production target, reconcile, then switch the domain. If the old VPS is needed after Vercel has accepted writes, reconcile the new database and R2 deltas first.

## Production domains

| Hostname | Vercel project root | Role |
| --- | --- | --- |
| `telalalbidaya.com` | `domain-placeholder` | Public “Reserved by Projekts” page until the Telal website is ready |
| `system.telalalbidaya.com` | `frontend` | Telal property management dashboard and Next.js API |

Select the Other framework preset for the placeholder. Vercel serves its `public` directory directly. Add any `www` redirect to the placeholder project when connecting the public domain. The admin project uses the Next.js preset and Node 22. Set `TELAL_ORIGIN=https://system.telalalbidaya.com` in production. Configure pooled Neon, private R2, and the Projekts PDF signing secret only on the admin project. Use a protected HTTPS preview and separate test data to verify the admin before attaching its production domain.

Allow `https://system.telalalbidaya.com` in R2 CORS for signed browser transfers. The admin browser calls the same-origin Telal API for sign-in and application data, and uses signed R2 URLs for file transfers. Telal calls the Projekts PDF renderer at `https://control.projektsvision.com` and stores rendered PDFs in R2.

At cutover, pause writes on the existing Telal VPS, take a fresh SQLite snapshot and upload manifest, import into an empty Neon target, and reconcile changed R2 objects before enabling writes on Vercel. The December 6, 2026 10:21 a.m. PKT snapshot is available for staging. Add the domain-specific DNS records shown by Vercel after assigning each hostname to its own project.

## Serverless optimization rollout

On an existing database, apply the following migrations in order on a direct PostgreSQL connection. Run the concurrent index statements outside a transaction. They are additive and can be applied before the app is deployed.

1. `db/003-query-indexes.sql` adds indexes for the paged lists and customer matches.
2. `db/004-pdf-export-jobs.sql` creates the authenticated export job table. The runtime database role needs SELECT, INSERT, and UPDATE on this table.
3. `db/005-invoice-number-uniqueness.sql` enforces invoice-number uniqueness. Check existing data with `SELECT tax_invoice_no, count(*) FROM transactions WHERE tax_invoice_no IS NOT NULL AND tax_invoice_no <> '' GROUP BY tax_invoice_no HAVING count(*) > 1;` and reconcile duplicates before running the migration. If a concurrent index build fails, inspect its validity before retrying.

On a fresh database, run these after the SQLite import or after applying the first two schema files. Rehearse migrations and rollback on a separate Neon branch. Confirm that invoice totals and the seven PDF document types match before production rollout.

The PostgreSQL workflow tests run in CI against an empty service database. Set `TELAL_TEST_DATABASE_URL` to an empty loopback PostgreSQL database to run them locally with `npm test`.

Until the job table and its grants are in place, PDF exports use the existing synchronous renderer and still download in the app. Applying the migration enables persistent PDF job progress automatically. PDF export jobs use Next.js `after` during the function's configured duration. If a job outlives its lease or the renderer fails, resubmitting the same export can reclaim the job. Direct downloads use short-lived, attachment-signed R2 URLs. Review database pool wait, Vercel function usage, and Neon compute and transfer from the protected staging deployment.

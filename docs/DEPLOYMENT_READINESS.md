# Phase 7 deployment readiness

The code built successfully with the existing locked Next.js stack. The app uses Node.js server rendering, Supabase HTTPS APIs and PostgreSQL functions. The SQLite prototype and browser PGlite fixture are separate from the Next.js runtime. Rule-based Smart Food Finder works with its optional AI key blank.

## Verified before release

- Hosted Supabase reports migrations 001–006, 12 RLS-enabled app tables, valid indexes and matching catalog and purchase data after reseeding. `npm run check:setup` succeeds for that project.
- The production build was started on loopback and verified against hosted Supabase. The browser audit passed all 54 fixture cases. Git checks cover the private environment, backup and review directories.
- The linked database retains two synthetic QA accounts, five mock sessions, and three synthetic receipts from Phase 6. They remain owner-scoped. Keep or archive them through an authorized process if required for submission. Existing immutable payment and order references must be considered before any cleanup.

## Complete authentication before public release

1. Decide the canonical HTTPS app origin. In the deployment environment set `NEXT_PUBLIC_APP_URL` to that exact origin, plus the Supabase project URL and publishable key. Store the server secret as a server-only deployment variable. Use [the environment setup](SETUP.md) and [the deployment guide](DEPLOYMENT.md).
2. In the existing Supabase dashboard, open **Authentication → URL Configuration**. Set **Site URL** to the canonical app origin and include its `/auth/confirm` callback under **Redirect URLs**. Match the signup callback including the validated `next` parameter when testing an alternate preview origin. For localhost testing, add `http://localhost:3000/**` if the app opens at that loopback origin. The review observed that the hosted generated link did not retain the requested localhost callback. [Supabase redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls)
3. Keep email confirmation enabled. Under **Authentication → Email** settings, enable custom SMTP for public signup, add the verified sender address and name, and enter the provider’s SMTP host, port and credentials. Set the permitted rate under Auth rate limits and confirm the sender domain with the provider. If using the default service for a closed demo, use an authorized team inbox. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
4. On the assigned site, register with an authorized test inbox, receive the confirmation email, follow the link and verify sign-in and the intended return page. A hosted token-hash callback passed with a generated link that sends no email. The full received-email flow is a release check.

## Publish and smoke test after authorization

Review the staged files, publish the existing branch and import the repository into the authorized Vercel project. Use the repository root, Next.js preset, supported Node.js 26.x, `npm ci`, and `npm run build`. After setting the public build variables, verify `/api/health`, the catalog, sign-in, a mock checkout, order details and logout on the canonical domain. Confirm production logs and the assigned URL before referring to a public deployment. The [Git and Vercel runbook](DEPLOYMENT.md) contains the commands.

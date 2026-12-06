# GitHub and Vercel deployment

The release candidate is in the Cravzo repository root on `main`. The project already has a GitHub `origin` and a working hosted Supabase database. Public release is pending authorization.

## 1. Review and commit the local candidate

From the repository root, verify that `origin` is the intended GitHub repository and compare the branches. Review any unexpected divergence before committing.

```sh
git status --short --branch
git remote -v
git fetch origin
git log --left-right --oneline origin/main...main
git add -A
git diff --cached --check
git diff --cached --name-only
git ls-files -- ".env*" "data/" ".vercel/" "rea-study/evidence/"
```

Only `.env.example` should appear for `.env*`. The evidence log lists the reference captures included in the release. Review the staged contents, confirm there are no local dumps or credentials, and commit locally.

```sh
git commit -m "Prepare Cravzo academic REA release"
```

After explicit authorization to publish, run the push below. A connected Vercel project may deploy automatically when `main` changes, so verify the integration before pushing.

```sh
git push -u origin main
```

## 2. Verify the existing Supabase project

Use the API URL, publishable key and server secret from the same existing project. Its six migrations, 12 RLS-enabled application tables, eight restaurants, 40 dishes, eight categories, four zones and seven active cart pricing rules were verified during Phase 8. The linked database is ready for deployment. Run `npm run check:setup` with the existing ignored `.env.local` to verify connectivity again. Keep the synthetic QA accounts and order records while publication is pending. The [database guide](DATABASE.md) has migration and seed instructions for reproducing the schema.

## 3. Configure Supabase Auth

Choose the actual canonical application origin, including its `https://` scheme, with no path, query or trailing slash. In the existing Supabase project, open **Authentication → URL Configuration**.

| Setting | Exact format |
| --- | --- |
| Site URL | `<HTTPS_APP_ORIGIN>` |
| Redirect URLs | `<HTTPS_APP_ORIGIN>/auth/confirm` |
| Vercel Production `NEXT_PUBLIC_APP_URL` | `<HTTPS_APP_ORIGIN>` |

Replace the placeholder with the assigned origin. Signup normally requests `/auth/confirm?next=%2Faccount` or `/auth/confirm?next=%2Fcheckout` on that origin. The confirmation handler exchanges an authorization code or verifies a signup token hash, creates the session and follows a validated return path. Use the canonical origin when signing up and testing. For an alternate origin such as a stable preview, allow the exact redirect targets needed for the flow there, including the query when used, for example `<HTTPS_PREVIEW_ORIGIN>/auth/confirm?next=%2Faccount`. Localhost callbacks belong to development. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

Keep email/password Auth and email confirmation enabled. The current Auth settings endpoint reports that signup, the email provider and confirmation are enabled. Verify the site URL, redirect allowlist and SMTP settings in the dashboard before release.

Use the existing **Confirm signup** email template if a real message lands on the canonical callback and completes the flow. The default `{{ .ConfirmationURL }}` code flow can require the browser that started signup. If a canonical token-hash link is needed, set the following in **Authentication → Email Templates → Confirm signup**. This variant uses the Site URL and sends the shopper to the default `/account` destination after verification.

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email">Confirm email address</a>
```

For public registration, open **Authentication → Email → SMTP Settings** and enable custom SMTP. Use a verified sender address and name. Enter the SMTP host, port, username and password in Supabase and confirm the Auth email rate limits there. For a closed demo using the built-in provider, use an eligible project team inbox. In either case, register a synthetic shopper with an authorized inbox, open the actual received message and check that the link confirms the account and establishes a session on the canonical HTTPS origin. Phase 8 verified Auth configuration through its settings endpoint. Inbox delivery remains unverified. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## 4. Import and deploy in Vercel

1. Once authorized, use **Add New → Project** and import the existing GitHub repository. Choose **Next.js**, keep the root directory at the repository root, and set the Production Branch to `main`.
2. Under **Build and Deployment**, select **Node.js 26.x**. Use `npm ci` as the Install Command and `npm run build` as the Build Command. Leave the default framework output, routing and server runtime. The npm lockfile is committed and the same Node major passed validation locally. [Vercel Next.js configuration](https://vercel.com/docs/frameworks/full-stack/nextjs), [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
3. Under **Settings → Environment Variables**, use the values below for Production. Scope Preview separately if you plan to verify it. If Vercel assigns the canonical origin only after the initial deployment, take it from **Domains**, set it in Vercel and Supabase, and redeploy before testing Auth. Choose **Deploy** after reviewing the variable scopes and build settings. Public variables are included at build time. [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github), [Vercel environment variables](https://vercel.com/docs/environment-variables)

| Environment variable | Production value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Existing project's Supabase API origin |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key from that project |
| `NEXT_PUBLIC_APP_URL` | Canonical HTTPS origin |
| `SUPABASE_SECRET_KEY` | Sensitive server-only secret from the same project |
| `ORDER_SIM_SECONDS` | Optional seconds per stage for new orders. Defaults to `30`. |
| `CRAVZO_SMART_OPENAI_API_KEY` | Optional sensitive server-only credential. Omit for rule-based search. |
| `CRAVZO_SMART_OPENAI_MODEL` | Optional model override used only with an API key. Defaults to `gpt-4.1-mini`. |

Repository tooling uses `CRAVZO_PLAYWRIGHT` for the local browser fixture and `NEXT_TELEMETRY_DISABLED` for test or build tooling. The retained SQLite prototype supports `PORT`, `CRAVZO_DB_PATH` and `CRAVZO_STAGE_SECONDS`. These settings belong to local tooling and the prototype. Configure SMTP separately in the Supabase dashboard.

### Runtime behavior

Next.js App Router pages and route handlers use Supabase over HTTPS. Orders use stored placement times and stage durations. The server derives progress on request and the browser polls, so there is no background worker or persistent application filesystem to configure. The shared catalog cache revalidates every 30 seconds. Cart quotes and payment confirmation read current data, and private API responses use `Cache-Control: no-store`. Supabase server session cookies are HttpOnly and SameSite=Lax, with Secure enabled on the configured HTTPS origin. Catalog images use local assets and a fallback.

## 5. Verify the live release

1. Open `/api/health` on the canonical origin and expect HTTP 200 with connected Supabase. Open Home, select a zone, open a restaurant menu, use search and filters, and compare cart pricing with the bill.
2. Verify registration with an actual email in an authorized inbox. Sign in, add and edit a delivery address, and confirm checkout. Try a simulated payment decline and retry, and check that confirmation yields one order. Review the timeline, receipt and order history.
3. Repeat the main flow on a mobile viewport. Check anonymous access to checkout and orders. Use two authorized test accounts to verify that a second shopper cannot access the first shopper's order. Check that the public site uses HTTPS and the server session cookie has Secure enabled.
4. Record the actual deployed URL and verified results in [PROGRESS.md](../PROGRESS.md). Use the [submission checklist](SUBMISSION_CHECKLIST.md) to track the remaining release steps.

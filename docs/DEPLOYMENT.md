# GitHub and Vercel deployment

Run publishing and deployment steps only after authorization. Use an empty GitHub repository for a first publication and an authorized Supabase project for the deployed data. The Next.js application lives in the repository root.

## 1. Verify the local candidate

Run `npm ci`, `npm run check`, `npm test`, `npm run build`, `npx playwright install chromium` and `npm run test:e2e`. Verify `.env.example` has placeholders and keep actual values in ignored environment files or encrypted deployment settings. The evidence log identifies captures excluded from publication.

## 2. Publish Git history

For a folder with no existing Git metadata, run the following from the root. In a repository that already has history, skip `git init`, review `git status` and keep its existing history.

```sh
git init -b main
git add -A
git diff --cached --check
git diff --cached --name-only
git ls-files -- ".env*" ".vercel/" "rea-study/evidence/"
git commit -m "Prepare Cravzo academic REA submission"
```

Review the staged paths before committing. Under `.env*` only `.env.example` should appear. The evidence list should contain the log and the approved captures. Inspect existing history separately if you are using an existing repository.

After review and authorization, replace `YOUR_ACCOUNT` and `YOUR_REPO` with the empty repository's actual owner and name. If `origin` already exists, use `git remote -v` to verify the destination and skip the add command when the destination is correct.

```sh
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPO.git
git push -u origin main
```

## 3. Prepare Supabase

1. In the chosen project, confirm email/password Auth and the Data API are enabled. Obtain the project API origin, publishable key, and server-only secret key. Use the same project for all three.
2. Follow the [migration commands](DATABASE.md#apply-migrations) to link, preview and apply all six migrations. Point a local ignored `.env.local` at the same project.
3. Run `npm run db:seed -- --dry-run`, `npm run db:seed`, and `npm run check:setup` in that order. The last command must return connected before you demonstrate checkout.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to the canonical HTTPS origin and add the complete callback URL ending in `/auth/confirm` as a redirect. For preview testing, use a stable HTTPS origin with its own exact callback and appropriate preview configuration. See the [Supabase redirect documentation](https://supabase.com/docs/guides/auth/redirect-urls).

## 4. Import into Vercel

1. Choose **Add New → Project** and import the GitHub repository. Select **Next.js** as the framework and the repository root as the root directory. Use `npm ci` as the Install Command and `npm run build` as the Build Command. Leave the framework output setting at its default.
2. Select Node.js 26.x, which matches the locally verified major and satisfies the repository's engine range. Keep the default Next.js server runtime.
3. Under **Environment Variables**, add the values below for the target environment. Use a single canonical HTTPS app origin in `NEXT_PUBLIC_APP_URL`. If the final origin is assigned only after the initial deployment, save it once Vercel assigns it, update the Supabase Auth settings, and redeploy before testing sign-in.
4. Choose **Deploy** only after authorization. After changing public environment variables, redeploy so Next.js includes the new values in the build. Preview and Production values are scoped separately. Do not set the test harness flag `CRAVZO_PLAYWRIGHT` on Vercel.

| Vercel variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | The chosen project's Supabase API origin |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Its publishable key |
| `SUPABASE_SECRET_KEY` | Its secret key, stored as a sensitive server variable |
| `NEXT_PUBLIC_APP_URL` | The assigned canonical HTTPS origin, with no path |
| `ORDER_SIM_SECONDS` | Optional stage interval. Use `3` for a brief academic demo or omit for 30 seconds. |
| `CRAVZO_SMART_OPENAI_API_KEY` | Optional sensitive server variable. Omit to use rule-based search. |

See [Vercel GitHub import](https://vercel.com/docs/git/vercel-for-github), [environment settings](https://vercel.com/docs/environment-variables) and [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## 5. Verify the assigned environment

1. Open `/api/health` on the assigned origin. Expect HTTP 200 and `"supabase":"connected"`. For HTTP 503, see the [setup diagnostics](DATABASE.md#readiness-and-sql-regression).
2. Open a seeded menu, add a dish and request a cart quote. Sign in with a designated demo account and repeat the [demo journey](DEMO_GUIDE.md), including mock payment, order detail and history.
3. Verify email confirmation from the canonical origin if enabled. Check protected pages in a fresh browser session. Record the actual verified URL and results in [progress](../PROGRESS.md).

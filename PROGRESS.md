# Cravzo progress

## 4 December 2026

- Reviewed the public Tezly reference repository and its architecture, database, pricing, testing and setup material. The test suite was reviewed through its documentation and package scripts.
- Reviewed Swiggy's public homepage, city discovery, search, restaurant menu and empty checkout. First-party material describes the subsequent steps. Authenticated Swiggy activity was outside this study. See the [evidence log](rea-study/evidence/README.md).
- Completed the MVP requirements, business rules, API and data model before implementation. The [traceability matrix](rea-study/TRACEABILITY.md) connects the findings to source files and checks.
- Implemented the local Cravzo site, server and SQLite database. Demo data, pricing, payment outcomes and delivery status are all served locally.
- Passed JavaScript syntax checks and seven HTTP integration tests on Node.js 26.13.1.
- Passed a local Chrome walkthrough at desktop and mobile widths. Verified search, menu navigation, cart changes, cancellation of a zone switch, payment decline and recovery, tracking through delivery and order history after reload. Inspected desktop and mobile homepage captures. The captures show Cravzo and are separate from reference research.


## Phase 2 — 4 December 2026

Implemented the Next.js App Router application in the Cravzo workspace root. The shell uses strict TypeScript, Tailwind and Lucide, and includes all 11 requested routes, responsive navigation, a location placeholder, loading and error boundaries, and a 404 page.

The independent backend exposes `GET /api/health`. The browser and server Supabase clients use validated public configuration. The shell runs with example or absent settings. The REA documentation and evidence were preserved, and the Phase 2 mapping was added to [traceability](rea-study/TRACEABILITY.md). The Phase 1 prototype remains runnable as `node src/server.js`.

| Check | Result |
| --- | --- |
| `npm ci` | Passed on Node.js 26.13.1. The installed Next.js version is 15.5.29. The lockfile override resolves Next.js to PostCSS 8.5.34. npm reported zero vulnerabilities after the clean install. |
| `npm run lint` and `npm run typecheck` | Passed. |
| `npm test` | Passed. Six Phase 2 Vitest cases and seven Phase 1 HTTP integration cases. |
| `npm run check:setup` | Passed with Supabase unconfigured. Git ignore verification covered local environment files and the `.env.example` exception. |
| `npm run build` and production startup | Passed. Verified the homepage, local food asset and health API, and reviewed the desktop and mobile homepage layouts. |
| `npm run test:e2e` | Six Playwright cases passed on desktop and mobile Chromium against a fresh production build. A development-server run passed four cases and timed out on the two deep-link sweeps while compiling routes. |
| `npm run db:seed` | Pending catalog migrations. The command reported the dependency and returned exit code 1. |

The route shells leave live Supabase access, authentication, catalog data, cart, checkout, simulated payments and order operations for later phases.

## Phase 3 — 5 December 2026

Added three PostgreSQL migrations for the 12 requested tables, row-level security, one profile per Auth user, and an atomic demo seed. Customer sessions can read their own private records. Payment and order writes are server-owned. An approved payment with the matching purchase snapshot is required to create an order, and the placed event finalizes the receipt lines.

Implemented email and password signup, login, logout and confirmation, along with cookie refresh, server-side session checks, request-scoped checkout and account pages, and saved delivery addresses. The demo seed provides four Mangaluru delivery zones, eight categories, eight fictional restaurants and 40 menu items. Nine local food assets include the fallback.

| Check | Result |
| --- | --- |
| `npm run check` | ESLint and strict TypeScript checks passed. |
| `npm test` | Passed 12 Vitest tests and seven prototype HTTP integration tests. |
| PostgreSQL migrations and SQL regressions | Passed in PostgreSQL 19 via disposable PGlite with Supabase-shaped roles. Verified RLS, cross-user isolation, restricted status writes, order snapshot integrity, supported restaurant zones, and atomic, data-preserving reseeding. |
| `npm run db:seed -- --dry-run` | Passed. Validated the fixture counts and local images without making a database request. |
| `npm run test:e2e` | All 12 desktop and mobile Playwright checks passed against a loopback Supabase fixture. Covered signup with and without confirmation, protected routes, login errors, sign-out, saved address persistence, and image fallback. |
| `npm run build` and local production smoke | Passed with the existing environment settings. The homepage loaded, protected pages redirected to sign-in, and `GET /api/health` returned HTTP 503 with `supabase: invalid`. Checked that the server-only key was absent from client JavaScript. |
| `npm run check:setup` | Hosted verification blocked. `NEXT_PUBLIC_SUPABASE_URL` points to a Dashboard page. The candidate API origin could not be reached, and there was no PostgreSQL connection or linked CLI project for migrations. |

The existing `.env.local` was preserved. Hosted migrations, the live seed and hosted email delivery remain unverified. The [database guide](docs/DATABASE.md) has the environment, migration, seed and confirmation instructions.


### Hosted Supabase follow-up

Verified HTTP 200 from the project's Auth API and corrected `NEXT_PUBLIC_SUPABASE_URL` in `.env.local`. The production build and smoke checks passed with the corrected URL. `GET /api/health` now returns HTTP 503 with `supabase: schema_missing`. The protected pages redirected to sign-in, and the server-only key was absent from client JavaScript.

The hosted database still needs the Phase 3 migrations and demo seed. No linked Supabase CLI project or database management connection was available.

## Phase 4 — 5 December 2026

Implemented the Cravzo homepage, restaurant listing, restaurant menus and search. The homepage includes original food photography, category cards, popular kitchens, demo offers and nearby restaurants. Listings combine vegetarian, rating, offer, delivery time, cuisine and price filters. Menus show diet and availability, and search provides debounced restaurant and dish results, suggestions, category filters and recovery states.

The selected demo area persists in a cookie and scopes discovery and search. The catalog reads active Supabase rows. Localhost shows the labeled demo seed catalog when hosted data is unavailable. The additive migration supplies discovery metadata and preserves existing records during reseeding.

Dishes can be added to the browser cart and the count persists on reload. Switching kitchens or delivery areas asks for confirmation when it will clear the cart. Quantity editing, checkout, payment and order handling remain deferred. The existing account address form now reloads its saved list after the server confirms the write.

| Check | Result |
| --- | --- |
| `npm run check` | ESLint and strict TypeScript passed. |
| `npm test` | 15 Vitest and seven prototype HTTP integration tests passed. |
| `npm run test:e2e -- --workers=2 --timeout=60000` | All 22 Playwright tests passed on desktop and mobile Chromium against the Supabase fixture. Coverage included filters, zone and cart persistence, menu search, search errors and recovery, auth and saved addresses. |
| `npm run build` and production smoke | Passed with the existing environment. Reviewed the homepage, loaded restaurant listing, menu and search in Chromium across 375, 768, 1024 and 1440 px. Verified keyboard access and persisted zone selection. |
| PostgreSQL migration and seed verification | All four migrations and the Phase 3 RLS regressions passed in disposable PGlite. Verified Phase 4 metadata backfill, preservation of edits and restricted seed execution. |
| `npm run db:seed -- --dry-run` | Passed. Validated eight restaurants, 40 menu items, eight categories and four delivery zones. |
| `npm run check:setup` | Exited with code 1. Hosted Auth responded, but the catalog schema is missing or incomplete. The production health endpoint returned HTTP 503 with `schema_missing`. |

Hosted migration and seeding remain pending. See the [database guide](docs/DATABASE.md) and [Phase 4 traceability](rea-study/TRACEABILITY.md#phase-4-frontend).


### Development server recovery

The active development server returned HTTP 500 while its shared output directory contained a production build. Moved the generated files out of the workspace and configured separate outputs for development, production and Playwright. The development server now serves Cravzo on port 3000.

Verified the homepage, restaurant listing and a menu in Chromium before and after the build and browser suite. Lint, strict TypeScript, 15 Vitest tests, seven prototype tests, the production build and all 22 Playwright tests passed. The browser-test build preserved the production build ID.

## Phase 5 — 5 December 2026

Implemented the persistent single-restaurant cart, quantity controls, clear and remove actions, navigation count, drawer and full cart page. Existing Phase 4 carts restore from localStorage. Cart review rechecks serviceability and availability for the selected delivery area, and quantity changes are limited to 1–9 per dish.

Added `POST /api/cart/price`, pure integer-paise pricing and a database migration for configurable demo charges and FIRST50. The server reads menu prices and rule values. Availability conflicts suppress the total and a rejected promo leaves an undiscounted quote. Delivery and promo eligibility use the food subtotal before discount. Simulated tax uses the discounted food amount and rounds to the nearest paise with half-paise ties rounded up.

| Check | Result |
| --- | --- |
| `npm run check` | ESLint and strict TypeScript passed. |
| `npm test` | 33 Vitest tests and seven prototype HTTP integration tests passed. |
| `npm run test:e2e -- --workers=2 --timeout=60000` | All 30 Playwright tests passed on desktop and mobile Chromium against the Supabase fixture. Covered cart replacement, location checks, coupon pricing, persistence and rejection of browser-supplied prices. |
| `npm run build` and production smoke | Passed. Reviewed the drawer at 375 px and the cart page at 1440 px, verified the server quote and restored the cart after reload using the labeled local preview. |
| PostgreSQL migration and permission regressions | Applied all five migrations and the demo seed in disposable PGlite. Phase 3 RLS checks and Phase 5 pricing-rule reads, restricted writes and authorized fee updates passed. |
| `npm run check:setup` | Hosted Auth responded. The catalog or pricing schema is missing or incomplete, and production health returned HTTP 503 with `schema_missing`. |

Hosted migrations and seeding remain pending. The [database guide](docs/DATABASE.md#phase-5-cart-pricing) and [traceability](rea-study/TRACEABILITY.md#phase-5-cart-and-pricing) describe the implementation and verification. Checkout, payments and orders remain outside this phase.

## Phase 6 — 5 December 2026

Added authenticated checkout with editable saved addresses, area validation, the current server bill and explicit confirmation. The demo supports UPI, card and cash on delivery. Payment sessions expire after 15 minutes. Failed payments can be retried within the original session, and cancellation or expiry preserves the cart.

The PostgreSQL checkout functions revalidate the receipt data and consume the payment session atomically with order creation. Replays return the original order. The matching browser cart clears after confirmation. Private history, receipts and mutation endpoints use verified owner identity.

Orders advance through six simulated stages from their saved placement time and server-configured stage duration. Customers can cancel before Preparing Food or reorder with current validation. Discovery, cart and order endpoints are recorded in the [API design](rea-study/API_DESIGN.md#phase-6-nextjs-api) and [traceability](rea-study/TRACEABILITY.md#phase-6-checkout-payment-and-delivery).

| Check | Result |
| --- | --- |
| `npm run check` | ESLint and strict TypeScript passed. |
| `npm test` | 37 Vitest tests, seven prototype HTTP tests and the PostgreSQL checkout integration suite passed. The database suite applied all six migrations and verified prior RLS and pricing regressions, idempotency, expiry, repricing, ownership, immutable receipts and terminal cancellation. |
| `npm run build` | Production build passed. |
| `npm run test:e2e -- --workers=2 --timeout=60000` | All 36 desktop and mobile Chromium tests passed. The home-to-order workflow, payment retry, delivery and history, COD, cancellation and reorder used the local Supabase HTTP fixture backed by PostgreSQL. |
| `npm run db:seed -- --dry-run` | Passed for eight restaurants, 40 items, eight categories and four zones. |
| `npm run check:setup` | Exited with code 1. Hosted Auth responded, but the catalog or pricing schema is missing or incomplete. Hosted checkout remains unverified. |

PGlite is a development dependency used to execute the actual migration and RPCs in tests. The hosted migration and seed remain pending. See the [database setup guide](docs/DATABASE.md#phase-6-checkout-and-delivery).

## Smart Food Finder — 5 December 2026

Added a natural-language finder at `/search/smart`, accessible from regular Search. The rule-based parser extracts dish category, cuisine, per-item budget in paise, vegetarian preference, and keywords. Results use active, available Supabase menu items from open restaurants serving the current zone. Shoppers can add a result to their cart or return to regular search.

An optional, server-only OpenAI interpreter returns Zod-validated filters for opted-in queries. Rule-based search remains the default. Failed or invalid provider responses return to rules. The model interprets search filters and has no cart, order or payment tools. Setup and examples are in the [Smart Food Finder guide](docs/SMART_FOOD_FINDER.md).

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | ESLint, strict TypeScript and production build passed. |
| `npm test` | 45 Vitest tests and eight integration tests passed. Coverage includes query parsing, matching, availability, mock-provider output validation and fallback. |
| `npm run test:e2e -- --workers=2 --timeout=60000` | All 40 desktop and mobile Chromium tests passed. A stalled order-history receipt navigation found during regression testing was corrected to load the receipt directly. |
| Production smoke and `npm run check:setup` | The hosted catalog or pricing schema is still missing or incomplete. The production finder reported unavailable database results and regular search remained available. Provider tests used mocked responses. |

## Application audit — 5 December 2026

Reproduced and fixed completed-payment replay clearing a newer cart, delayed reorder overwriting second-tab edits, and mismatched-origin location changes. Added bounded JSON inputs and HttpOnly auth cookies, improved readiness checks for missing seeded data, corrected cart labels and loading feedback, and optimized hero delivery and background navigation.

| Check | Result |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed. |
| `npm test` | 51 Vitest cases, seven prototype HTTP tests and the PostgreSQL integration suite passed. |
| `npm run test:e2e -- --workers=2 --timeout=60000` | All 44 desktop and mobile Chromium tests passed. |
| Production and fixture smoke | Verified the five protected-page redirects, checked public assets and responses for the configured secret, and found zero axe violations or browser console errors across the sampled views. The 375 px hero response dropped from 327,772 to 18,538 bytes. |
| `npm run check:setup` | Hosted Auth responded. Catalog or pricing schema is missing or incomplete, and production health returned 503 with `schema_missing`. |

See the [test report](docs/TEST_REPORT.md) for cases, measurements, fixed defects and remaining limits. Git ignore rules passed in a temporary repository because this workspace has no Git metadata.

## Playwright regression follow-up — 5 December 2026

The Smart Food Finder route now opens directly from Search. The browser test verifies the URL before checking results and adding a dish. The full checkout test has a 60-second budget for the existing journey, including the six-stage timeline. Playwright uses two workers against the shared local servers.

- `npm run test:e2e` passed all 44 desktop and mobile Chromium tests using the local Supabase-compatible fixture. The previously failing checkout and Finder cases passed.
- `npm run check` passed ESLint and strict TypeScript.
- `npm test` passed 51 Vitest cases and eight Node test cases, including the disposable PostgreSQL integration.
- `npm run build` passed the standalone production build.

## Final academic submission preparation — 5 December 2026

The local submission is ready for review. The README describes the current Next.js and Supabase implementation, and links to the API reference, refreshed setup and database guides, deployment steps, test report, three real local screenshots, timed demo and submission checklist. The REA index preserves the method, observations, design decisions and traceability. Four previously captured public Swiggy views are indexed with provenance limits. Four captures showing account, cart or address details stay local under Git ignore rules.

| Verification | Result |
| --- | --- |
| Clean `npm ci` and production dependency audit | 377 packages installed from the lockfile. The registry reported zero production dependency advisories. |
| `npm run check`, `npm test` and `npm run build` | Lint, strict TypeScript and production build passed. All 51 Vitest cases and eight Node test cases passed. |
| `npm run test:e2e` | 44/44 desktop and mobile Chromium tests passed after recovering disk space and preventing early Finder input. The optional model was disabled. |
| Migrations and seed | All six migrations applied on disposable PostgreSQL. The dry run passed. Two seed commands preserved existing order, payment, profile, address and catalog edits. |
| Clean staged snapshot | The 189-file Git candidate excluded real environment files and private captures. Whitespace, documentation paths and credential checks passed. It passed lint, type checking and production build without private environment values. Loopback rendered the catalog preview and health correctly reported unconfigured Supabase. |
| `npm run check:setup` | Passed with the loopback fixture. The configured hosted project returned exit 1 because the catalog or pricing schema remains incomplete. |

GitHub publication, hosted migration and seed, Vercel deployment, and hosted checkout and email confirmation are pending. This workspace has no existing Git history. Release validation used an isolated temporary index. Follow the [deployment guide](docs/DEPLOYMENT.md), [demo guide](docs/DEMO_GUIDE.md) and [submission checklist](docs/SUBMISSION_CHECKLIST.md).

## Local release handoff — 5 December 2026

Initialized the Cravzo repository on `main` and checked all 189 staged files. The credential scan found no configured secret in the staged snapshot. Git excluded the private environment file and private research captures. ESLint, strict TypeScript, 51 Vitest cases and eight Node test cases passed on this recheck.

The hosted readiness check again returned exit 1. Supabase Auth responded and the catalog or pricing schema remains incomplete. The remote repository, Vercel target and authorization for hosted changes are pending.

## Hosted catalog and pricing recovery — 6 December 2026

The configured Supabase project accepted both project API keys. Its 12 base tables were available, but discovery and pricing column probes returned PostgreSQL error 42703. The CLI reported no recorded Cravzo migration versions. A read-only Postgres inventory matched all objects from migrations 001–003, including columns, constraints, indexes, function definitions, triggers, grants and RLS policies. The original seed had already inserted 8 restaurants, 40 menu items, 8 categories, 4 zones, 22 area mappings and one legacy pricing rule.

Recorded versions 001–003 after the schema comparison. A scoped dry run previewed 004 and 005 only. Applied `20261205000400_cravzo_catalog_discovery.sql` and `20261205000500_cravzo_cart_pricing.sql`. Phase 4 supplied the discovery columns and `seed_demo_discovery(jsonb)`. Phase 5 supplied `pricing_rules.rate_basis_points`, seven active rules and their read policy. The checked-in migration SQL, application code and visual design required no changes.

| Check | Result |
| --- | --- |
| `npm run db:seed -- --dry-run` and `npm run db:seed` | Passed. The seed populated discovery metadata on the existing demo rows. Existing row counts were preserved. |
| `npm run check:setup` and `GET /api/health` | Exit 0 and HTTP 200 with Supabase connected. |
| Hosted schema verification | Remote versions 001–005 are recorded. Postgres metadata matches a clean run of those files. RLS is enabled on all 12 application tables. The legacy pricing rule remains alongside the seven cart rules. |
| Production browser and API smoke | The built homepage rendered hosted records, and restaurant and menu endpoints reported `source: "supabase"`. Menu and search returned Garden Biryani, and the cart API and UI agreed on ₹285.45. The smoke used the configured `http://localhost:3000` origin. |
| `npm run check`, `npm test`, `npm run build` | ESLint, strict TypeScript, 51 Vitest cases, eight Node tests and the production build passed. The local PostgreSQL tests also exercised migration 006. |

Hosted migration 006 is pending. It replaces generated totals in the payment and order tables and is outside this catalog and pricing repair. Hosted payment and order workflows were not exercised. The [database guide](docs/DATABASE.md) records the recovery sequence and scope.

## Hosted Phase 6 completion — 6 December 2026

Verified the remote PostgreSQL 17.12 schema and history before applying migration 006. It had no payment sessions, orders, order items or order events. Revised the pending file to update both stored-generated `total_paise` expressions in place and bound lock wait time to five seconds. The transaction extends the price snapshots, payment states and timeline. A legacy-data regression preserved the totals, existing column identities, a dependent index, timestamps and events. The dry run listed only 006, and the hosted history now records 001–006.

The hosted production-build browser run used two synthetic Supabase Auth accounts. It verified restaurant-to-receipt checkout, save/edit/select address, card failure and retry, overlapping confirmation, successful UPI with FIRST50, cash on delivery and cancellation. It also verified replay of a cancelled payment, expiry on a newly created synthetic session, order history and reorder. The six-stage timeline persisted across refresh, restarting Next.js, and signing out and back in. Hosted counts show three synthetic receipts, five sessions, and no duplicate receipt per payment. The synthetic records remain available for verification.

Security checks rejected invalid quantities, an invalid PIN, a missing address, an invalid coupon, altered review totals, anonymous access, and access by the second shopper. Direct customer updates to payment status and order totals returned insufficient privilege. RLS remains enabled on all 12 tables. The configured server key was absent from public build assets, and the seeded catalog and pricing rows matched the pre-migration snapshot exactly.

| Verification | Result |
| --- | --- |
| `npm run db:seed` and `npm run check:setup` | Passed against the linked Supabase project. |
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed. |
| `npm test` | 51 Vitest cases and nine Node tests passed, including the two PostgreSQL integration cases. |
| `npm run test:e2e` | 44 passed on desktop and mobile Chromium against the local fixture. |
| Hosted browser and API verification | Passed against real hosted Supabase using the production build on loopback. |

See [database recovery details](docs/DATABASE.md#phase-6-hosted-checkout-migration) and the [hosted test evidence](docs/TEST_REPORT.md#phase-6-hosted-verification--6-december-2026). The private preflight snapshot is under the Git-ignored `data/phase6-backup/` directory. Phase 6 checkout and orders are verified against hosted Supabase. This run did not exercise email delivery or a public Next.js deployment.

## Phase 7 final audit — 6 December 2026

Completed the final quality audit and local release preparation. At 1920 px the hero headline stays on its intended two lines, and the narrow checkout edit action retains an address-specific accessible name. The search form now waits for hydration. Tracking resumes after a transient failure and offers an immediate retry. Duplicate signup provides the confirmation or sign-in guidance. Browser response headers restrict framing, MIME sniffing and referrers from Auth confirmation. Kept checkout and cart validation on fresh catalog data while adding a 30-second revalidated public browse cache.

- Lint, TypeScript, production build and `npm test` passed. All 60 unit and integration tests remain. The final fixture run passed 54 Chromium cases, including the 44 prior cases and 10 new browser executions.
- Measured 105 visits per run across seven widths from 320 to 1920 px. Observed no document overflow. Axe reported zero violations across the 15 sampled mobile-width states. Three sequential listing requests used five upstream catalog reads after the change, down from 15.
- The hosted project retains migrations 001–006, 12 RLS-enabled tables, 18 foreign keys, 36 valid indexes, seven active cart rules and consistent receipts. Seed and setup checks passed. Catalog rows and historical records were identical before and after seed. The two synthetic accounts and three receipts remain.
- The final production build passed hosted catalog, fresh quote, anonymous rejection, confirmation-token callback and owner-isolation smoke checks. No configured secret was found in public build assets or the Git checks. The npm registry reported zero advisories.
- The Tezly reference and Cravzo findings, decisions, evidence and traceability were rechecked. An official assessment rubric was unavailable.

The [audit report](docs/TEST_REPORT.md#phase-7-final-audit--6-december-2026) records fixture and hosted results separately. The [deployment readiness guide](docs/DEPLOYMENT_READINESS.md) records the remaining release steps. Hosted confirmation is enabled. The provider-generated link dropped the requested localhost callback, so configure and verify the canonical callback and actual inbox delivery on the release origin. Public deployment remains pending.

## Phase 8 release preparation — 6 December 2026

Prepared the existing Cravzo repository for academic submission, the GitHub release and a Vercel deployment. Updated the README architecture and database overview, deployment and Auth instructions, demo guide and submission checklist. Added the [project summary](docs/PROJECT_SUMMARY.md).

Added `coverage/` to `.gitignore`. Scanned 195 release candidate files and 189 Git history blobs for configured secrets, credential patterns and sensitive paths. The index had no staged files. Scanned 54 public build assets for configured secrets. No findings were reported. The repository is on `main` with an existing GitHub `origin`. The working changes remain local.

| Command or check | Actual result |
| --- | --- |
| `npm run check:setup` | Exit 0. Hosted Supabase Auth, catalog and pricing checks reported connected. |
| `npm run lint` and `npm run typecheck` | Exit 0 for both. |
| `npm test` | 60 passed. 51 Vitest and nine Node tests, including PostgreSQL integration and the retained SQLite prototype. |
| `npm run build` | Exit 0. Next.js 15.5.29 production build on Node.js 26.13.1 and npm 11.20.0. |
| `npm run test:e2e` | 54 passed in 1.7 minutes across desktop and mobile Chromium. The loopback fixture used disposable PostgreSQL. |
| `npm audit` | Zero reported advisories. |
| Production smoke on loopback | The 375 px homepage displayed hosted catalog data without document overflow. Hosted menu and search returned Garden Biryani. The cart API quoted ₹285.45 and rejected an unconfigured origin with 403. The orders API rejected an anonymous request with 401. |

The hosted migration history and data matched Phase 7. Verified all six migrations, 12 RLS-enabled tables, 16 policies, 18 foreign keys and 36 valid indexes. The catalog has eight restaurants, 40 dishes, eight categories, four zones and seven active cart pricing rules. The two synthetic QA accounts, five payment sessions and three receipts remain. The read-only check found zero duplicate orders or total mismatches. No hosted migrations, seed writes or data cleanup ran during Phase 8.

Hosted Auth reports that signup, the email provider and email confirmation are enabled. The dashboard's current Site URL, redirect allowlist and SMTP settings require review at release. The production origin is still pending. After publication is authorized, assign the canonical HTTPS origin, add its `/auth/confirm` redirect in Supabase, verify real email delivery with an authorized inbox and run the live smoke checks. The official assessment rubric was unavailable. [Deployment guide](docs/DEPLOYMENT.md), [submission checklist](docs/SUBMISSION_CHECKLIST.md)

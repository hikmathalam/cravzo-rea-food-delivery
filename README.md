# Cravzo

**Good Food. Great Mood.**

Cravzo is an academic REA project that takes a shopper from choosing a delivery area to following a simulated food order. It uses original Cravzo branding, a fictional Mangaluru catalog and an independent Next.js and Supabase implementation.

## REA objective

Translate publicly visible food-ordering journeys into requirements, data relationships, business rules and testable behavior. The [Swiggy website](https://www.swiggy.com/) is the reference application. The [Tezly reference repository](https://github.com/nxtwaveacademy/tezlt-rea-blinkit) informed the research-to-implementation workflow. Cravzo uses its own UI, database, prices, APIs and assets. The [REA study](rea-study/README.md) records observations, project decisions, [evidence](rea-study/evidence/README.md) and [requirement-to-test traceability](rea-study/TRACEABILITY.md).

## Features

- Choose one of four demo delivery zones. Browse eight fictional restaurants, apply restaurant filters and search 40 dishes or open a menu.
- Search by dish or restaurant, or use Smart Food Finder for queries such as “Vegetarian pizza under ₹400.” Rule-based interpretation works without an AI key.
- Add items to a single-restaurant basket, review it in the cart drawer or cart page, change quantities and resume after refresh. The server validates availability and calculates the bill in integer paise.
- Sign up or sign in with email and password. Save or edit an address in the active zone and explicitly confirm checkout.
- Simulate UPI, card or cash on delivery. Try a declined payment, retry it or cancel a payment session. A successful confirmation creates one order.
- Follow six simulated delivery stages, cancel before food preparation begins, open order history and rebuild a cart from current catalog prices.

## Stack and architecture

Next.js 15 App Router, React 19, strict TypeScript, Tailwind CSS, Lucide React, Zod, Supabase JS and SSR, PostgreSQL, ESLint, Vitest and Playwright. Dependencies are pinned in the npm lockfile.

| Directory | Responsibility |
| --- | --- |
| `src/app/`, `src/components/` | Pages, shared UI and same-origin route handlers |
| `src/features/`, `src/lib/supabase/` | Discovery, cart, auth, orders, Smart Food Finder and database clients |
| `supabase/migrations/`, `scripts/` | Schema, RLS, checkout functions, catalog seed and readiness check |
| `tests/`, `supabase/tests/` | Unit, PostgreSQL and browser coverage |
| `src/server.js`, `src/prototype-assets/`, `test/` | Retained Phase 1 SQLite prototype and integration tests |

The Next.js server verifies identity, validates commands and uses PostgreSQL for atomic payment and order writes. The browser stores cart selections locally and receives authoritative quotes from the server.

```mermaid
flowchart LR
    Browser["Browser · React UI and saved cart"]
    Next["Next.js App Router · pages and route handlers"]
    Auth["Supabase Auth · email/password and sessions"]
    DB["Supabase PostgreSQL · RLS and transactions"]
    Browser <-->|Pages and same-origin requests| Next
    Next <-->|Account and session| Auth
    Next <-->|Catalog, prices and orders| DB
```

The database has 12 application tables for service areas, restaurants, menus, account profiles, addresses, pricing, payment sessions and orders. Totals use integer paise. Order line items and addresses are saved as purchase snapshots. A PostgreSQL function consumes an eligible payment session and creates one order in a transaction. Tracking uses saved timestamps and per-order stage duration. [Architecture](docs/ARCHITECTURE.md), [database and migration guide](docs/DATABASE.md), [API reference](docs/API.md)

## Install and run

Use Node.js 22.18 or newer and npm. Run these commands in the project root.

```sh
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:3000). Without Supabase, the loopback UI can show a labeled browse-and-cart preview. For the complete journey, copy `.env.example` to `.env.local` and fill in the connection values. The linked hosted database already has all six migrations and the seed catalog. For a fresh database, follow the migration guide and run the seed steps below. [Environment template](.env.example), [apply migrations](docs/DATABASE.md#apply-migrations)

```sh
npm run db:seed -- --dry-run
npm run db:seed
npm run check:setup
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, the server-only `SUPABASE_SECRET_KEY`, and the browser origin in `NEXT_PUBLIC_APP_URL`. Leave `CRAVZO_SMART_OPENAI_API_KEY` empty for rule-based search. The setup guide lists the optional variables and shows how to run the full application with its disposable loopback fixture. [Setup guide](docs/SETUP.md), [database guide](docs/DATABASE.md)

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run check:setup
```

On 6 December 2026, `npm run check:setup` confirmed the hosted database was connected. Lint, strict TypeScript and the production build passed. `npm test` passed all 60 unit and integration cases. Playwright passed all 54 desktop and mobile Chromium cases using a loopback Supabase HTTP fixture backed by disposable PostgreSQL. The npm registry reported zero advisories. [Phase 8 progress](PROGRESS.md#phase-8-release-preparation--6-december-2026), [test report](docs/TEST_REPORT.md)

## Submission and deployment

The release candidate is ready for academic review. Publishing the current Git changes and deploying to Vercel require authorization. [Project summary](docs/PROJECT_SUMMARY.md), [deployment guide](docs/DEPLOYMENT.md), [3–5 minute demo](docs/DEMO_GUIDE.md), [submission checklist](docs/SUBMISSION_CHECKLIST.md)

## Phase 7 verification

The final audit passed 60 unit and integration tests and 54 fixture browser cases. The production build was also tested on loopback against hosted Supabase. The local viewport audit found no document overflow in 105 visits. The [test report](docs/TEST_REPORT.md) distinguishes those checks from public deployment and email delivery.

- [Security audit](docs/SECURITY_AUDIT.md) and [bug fixes](docs/BUG_FIX_REPORT.md)
- [Performance and responsive measurements](docs/PERFORMANCE_REPORT.md)
- [Deployment readiness and email configuration](docs/DEPLOYMENT_READINESS.md)
- [REA compliance review](docs/REA_COMPLIANCE.md)

## Screenshots

Captured in Chromium on 5 December 2026 from Cravzo's local fixture with fictional catalog data.

![Cravzo desktop homepage with delivery zone, search and food categories](docs/screenshots/home.png)

[Smart Food Finder results](docs/screenshots/finder.png) · [Spice Junction mobile menu](docs/screenshots/menu-mobile.png)

## Known limitations

- Delivery areas, kitchens, fees, coupons, payment and order tracking are simulations. The project uses no live delivery service or actual payment credentials. Restaurant offer labels are sample catalog data. FIRST50 is the promotion applied by the pricing engine.
- The hosted database is ready. Public deployment, canonical HTTPS Auth configuration and real confirmation-email delivery are pending. The official REA assessment rubric was unavailable. [Deployment guide](docs/DEPLOYMENT.md), [REA compliance review](docs/REA_COMPLIANCE.md)
- Browser verification covers desktop and mobile Chromium emulation. Optional provider behavior is tested with mock responses. The local SQLite prototype is kept for REA history.

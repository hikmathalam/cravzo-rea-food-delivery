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

The Next.js server verifies identity, validates commands and uses PostgreSQL for atomic payment and order writes. The browser stores cart intent locally and receives authoritative quotes from the server. See the [architecture](docs/ARCHITECTURE.md) and [API reference](docs/API.md).

## Install and run

Use Node.js 22.18 or newer and npm. Run these commands in the project root.

```sh
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:3000). Without Supabase, the loopback UI can show a labeled browse-and-cart preview. For the complete journey, copy [the environment template](.env.example) to `.env.local`, configure a Supabase project, apply all six migrations, then run the following.

```sh
npm run db:seed -- --dry-run
npm run db:seed
npm run check:setup
```

Set the project API URL and publishable key, the server-only `SUPABASE_SECRET_KEY`, and the exact browser origin in `NEXT_PUBLIC_APP_URL`. Leave `CRAVZO_SMART_OPENAI_API_KEY` empty for rule-based search. The [setup guide](docs/SETUP.md) lists every variable and shows how to run the full application locally with its disposable fixture. The [database guide](docs/DATABASE.md) has the migration and Auth steps.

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

The browser suite builds the application and uses a loopback Supabase HTTP fixture with a disposable PostgreSQL database. The setup check is separate and reports readiness of the configured Supabase project. See the [test report](docs/TEST_REPORT.md) for executed results.

## Submission and deployment

Follow the [deployment guide](docs/DEPLOYMENT.md) for Git commands, Supabase configuration and Vercel import and verification. Rehearse with the [3–5 minute demo guide](docs/DEMO_GUIDE.md) and review the [submission checklist](docs/SUBMISSION_CHECKLIST.md).

## Screenshots

Captured in Chromium on 5 December 2026 from Cravzo's local fixture with fictional catalog data.

![Cravzo desktop homepage with delivery zone, search and food categories](docs/screenshots/home.png)

[Smart Food Finder results](docs/screenshots/finder.png) · [Spice Junction mobile menu](docs/screenshots/menu-mobile.png)

## Known limitations

- Delivery areas, kitchens, fees, coupons, payment and order tracking are simulations. The project uses no live delivery service or actual payment credentials. Restaurant offer labels are sample catalog data. FIRST50 is the promotion applied by the pricing engine.
- A hosted demo requires a migrated and seeded Supabase project, matching Auth callback settings and a working server secret. Hosted readiness and email delivery are reported separately from fixture verification.
- Browser verification covers desktop and mobile Chromium emulation. Optional provider behavior is tested with mock responses. The local SQLite prototype is kept for REA history.

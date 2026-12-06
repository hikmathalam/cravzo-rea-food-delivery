# Cravzo project summary

**Good Food. Great Mood.**

Cravzo is an academic reverse-engineering and reconstruction project for a food delivery workflow. The study used public Swiggy interactions to identify the stages of choosing a delivery area, discovering a restaurant, ordering and tracking. The Tezly reference repository informed how the team turned observations into requirements, architecture and tests. Cravzo has its own interface, API, database schema, pricing rules and fictional Mangaluru catalog. [Swiggy public site](https://www.swiggy.com/), [Tezly reference repository](https://github.com/nxtwaveacademy/tezlt-rea-blinkit)

## What the application does

A shopper selects a supported delivery zone, browses and filters restaurants, and searches their menus. Smart Food Finder handles queries such as “Vegetarian pizza under ₹400” with catalog-backed rules and an optional server-side language model. The shopper can save a cart, sign in, add a delivery address and complete a demo payment. Order history, progress, early cancellation and reorder use the order data saved for the authenticated shopper.

## How it works

Next.js App Router serves the interface and validates requests. Supabase provides email/password Auth and PostgreSQL. The database holds 12 application tables that cover the catalog and delivery zones, accounts and addresses, pricing, payment sessions, and order snapshots and events. RLS scopes shopper records. The server calculates totals from the current catalog in integer paise. An atomic payment confirmation creates one order per session, and the timeline derives from stored timestamps.

## Verification and evidence

- Phase 8 setup, lint, TypeScript, tests and production build passed. The suite ran 60 unit and integration tests and 54 Chromium browser cases using a disposable fixture. npm reported zero advisories.
- Hosted Supabase has six applied migrations, 12 RLS-enabled tables, eight restaurants, 40 items, eight categories, four zones and seven active cart rules. Phase 6 exercised hosted checkout and ordering through a production build on loopback. Phase 8 rechecked schema and data preservation.
- The study links observations, requirements, code and tests. Its evidence log records source access and provenance. Genuine screenshots of Cravzo are included separately. [REA study](../rea-study/README.md), [evidence log](../rea-study/evidence/README.md), [traceability](../rea-study/TRACEABILITY.md), [screenshots](../README.md#screenshots), [test report](TEST_REPORT.md)

## Demo and limitations

Use the [3–5 minute demo](DEMO_GUIDE.md) to show discovery, rule-based search, server-side totals, an unsuccessful mock payment followed by a successful retry, and the simulated timeline and receipt. All payments, delivery stages, delivery coverage and catalog details are demonstrations. The official assessment rubric was unavailable. GitHub publication, public deployment and confirmation-email delivery are pending. [Release guide](DEPLOYMENT.md), [submission checklist](SUBMISSION_CHECKLIST.md)

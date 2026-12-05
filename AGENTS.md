# Cravzo project instructions

Cravzo is an independently branded academic food delivery demo. Use **Cravzo** and **Good Food. Great Mood.** in customer-facing material.

## REA and evidence

- Use publicly accessible, authorized sources. Stop at sign-in or access restrictions. Never use Swiggy's private endpoints, proprietary code, brand assets, menu data, or exact UI.
- Record the source, date, access method and limits in `rea-study/evidence/README.md`. Treat public UI text, first-party documentation and Cravzo design decisions as separate kinds of evidence. Record unknowns and never invent captures or network traffic.
- Keep research notes, requirements and traceability current when scope or behavior changes. Give code and test paths in `rea-study/TRACEABILITY.md`. Mark manual checks with their execution status.
- Use fictional restaurants and delivery details, original or properly licensed visuals, and simulated payment and tracking. Core functionality must run with no paid service or external credentials.

## Coding standards

- Use readable JavaScript ES modules and built-in Node APIs. Keep HTTP routing, domain rules, database schema and browser rendering in their own modules. Use semantic HTML and explicit labels, visible focus and live status for asynchronous feedback.
- Validate input at the API boundary. Use bound SQL parameters and foreign keys. Store money as integer paise. Calculate totals on the server, resolve access from the session cookie, and snapshot order data at placement.
- Make cart revisions and checkout idempotency explicit. Keep multi-record changes transactional. Preserve order history across catalog changes and process restarts. Avoid real personal data in fixtures, logs and captures.
- Run `npm run check` and `npm test` before delivery. Update or add tests for changed rules, especially stale carts, duplicate checkout, money, failure recovery and session isolation. Follow the manual walkthrough in `docs/TESTING.md` for UI changes.


## Phase 2 application

- Use the Next.js App Router and strict TypeScript for new code. Keep the Phase 1 prototype in JavaScript. Keep components, server logic and infrastructure adapters in their existing folders.
- Use `npm run check` and `npm test` for local checks. For route or shell changes also run `npm run build` and `npm run test:e2e`. Record the checks that actually ran in `PROGRESS.md`.
- The Phase 2 shell must run with example or absent Supabase settings. Keep project secrets in ignored local environment files.

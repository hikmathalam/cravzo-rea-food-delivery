# Traceability

The finding IDs resolve to [observations](OBSERVATIONS.md), the requirement IDs to [requirements](../docs/REQUIREMENTS.md), and the test IDs to [testing](../docs/TESTING.md). The opening table maps the original prototype. The later tables track the Next.js implementation and browser regressions.

| Research finding or design input | Requirement | Implementation files | Verification target |
| --- | --- | --- | --- |
| O-S1, O-T2, O-T5. Location drives the catalog. | R-01, BR-01 | `src/prototype-assets/app.js`, `src/server.js`, `src/store.js`, `src/schema.sql` | `test/api.test.js` T-01; walkthrough steps 1 and 3 |
| O-S2, O-T3. Discovery and menu availability. | R-02 | `src/prototype-assets/app.js`, `src/store.js`, `src/seed.js` | `test/api.test.js` T-01, T-02; step 2 |
| O-S3, O-T5. Search for restaurants and dishes, with no AI dependency. | R-03 | `src/prototype-assets/app.js`, `src/store.js` | `test/api.test.js` T-02; step 2 |
| O-S4, O-T2, O-T3. Cart review and server authority. Cravzo selects a single kitchen, a flat fee and revision checks. | R-04, BR-02, BR-03 | `src/prototype-assets/app.js`, `src/store.js`, `src/schema.sql` | `test/api.test.js` T-03, T-04; steps 2–3 |
| O-S4, O-T3. Checkout confirmation and order creation. Cravzo chooses payment simulation and replay semantics. | R-05, BR-04, BR-05 | `src/prototype-assets/app.js`, `src/server.js`, `src/store.js`, `src/schema.sql` | `test/api.test.js` T-04, T-05; step 4 |
| O-S5, O-T3. Tracking and history. Cravzo chooses elapsed stages and cookie ownership. | R-06, BR-06, BR-07 | `src/prototype-assets/app.js`, `src/store.js`, `src/schema.sql` | `test/api.test.js` T-06; step 5 |
| O-T1, O-T4, O-T5. Independent brand and reproducible demo. | R-07 | `src/prototype-assets/index.html`, `src/prototype-assets/styles.css`, `src/seed.js`, `package.json`, `docs/SETUP.md` | `test/api.test.js` T-07; step 1 and setup commands |
| O-T3, O-T4. Ownership and documented checks. Cravzo chooses HTTP-only browser sessions and same-origin mutations. | R-08 | `src/server.js`, `src/store.js`, `docs/TESTING.md`, `rea-study/evidence/README.md` | `test/api.test.js` T-04, T-06, T-07; step 5 |


## Phase 2 application shell

The table above describes the Phase 1 prototype. Its HTML, CSS and browser script now live under `src/prototype-assets/` and remain served by the Phase 1 server.

| Research finding or design input | Phase 2 scope | Implementation | Verification |
| --- | --- | --- | --- |
| O-S1, O-S2, O-S3 | Location disclosure, fictional restaurant route previews and search entry | `src/components/shell/site-header.tsx`, `src/app/restaurants/`, `src/app/search/`, `src/features/discovery/` | `tests/e2e/phase2-shell.spec.ts`, `tests/unit/phase2.test.ts` |
| O-S4, O-S5 | Cart, account, checkout, payment and order route shells | `src/app/cart/`, `src/app/account/`, `src/app/login/`, `src/app/checkout/`, `src/app/payment/`, `src/app/orders/` | `tests/e2e/phase2-shell.spec.ts` |
| O-T2, O-T4 and R-07 | Reproducible Next.js shell, health endpoint and Supabase configuration boundary | `package.json`, `src/app/api/health/route.ts`, `src/lib/supabase/`, `scripts/check-setup.mjs` | `tests/unit/phase2.test.ts`, Playwright, lint, typecheck and build |


## Phase 3 database and authentication

| Research finding or design input | Phase 3 scope | Implementation | Verification |
| --- | --- | --- | --- |
| O-S1, O-S2, O-T3 | Service zones, restaurants, categories and paise-priced menu data | `supabase/migrations/`, `scripts/demo-catalog.mjs`, `scripts/db-seed.mjs`, `src/components/food-image.tsx` | PostgreSQL seed and reseed verification, `npm run db:seed -- --dry-run` |
| O-S4, O-T3, BR-07 | Password auth, confirmed email, owner-only profile and addresses | `src/features/auth/`, `src/app/auth/confirm/`, `src/app/account/`, `src/app/checkout/`, `supabase/migrations/` | `tests/e2e/phase3-auth.spec.ts`, `supabase/tests/phase3.sql` |
| O-S4, O-S5, BR-03 through BR-06 | Server-owned payment status, immutable receipts and ordered delivery events | `supabase/migrations/` | `supabase/tests/phase3.sql` |
| O-T4 | Reproducible setup and actual Supabase health reporting | `docs/DATABASE.md`, `scripts/check-setup.mjs`, `src/app/api/health/` | `tests/unit/phase3.test.ts`, `npm run check:setup` |


## Phase 4 frontend

| Research finding or design input | Phase 4 scope | Implementation | Verification |
| --- | --- | --- | --- |
| O-S1, O-S2, O-T2, R-01 and R-02 | Persisted demo zone, nearby kitchens, categories, offers, and filterable lists | `src/features/discovery/data.ts`, `src/app/api/catalog/location/route.ts`, `src/app/page.tsx`, `src/app/restaurants/`, `supabase/migrations/20261205000400_cravzo_catalog_discovery.sql` | `tests/unit/phase4.test.ts`, `tests/e2e/phase4-discovery.spec.ts` |
| O-S2, O-S3 and R-03 | Category menus and debounced restaurant and dish search | `src/features/discovery/restaurant-menu.tsx`, `src/features/discovery/search-experience.tsx`, `src/app/api/catalog/search/route.ts` | Search, menu, retry and empty-result browser cases |
| O-S4, BR-01, BR-02 and R-04 | Browser-local Add controls, cart count, and confirmed replacement across kitchens or areas | `src/features/discovery/basket.ts`, `src/features/discovery/cart-summary.tsx` | Menu Add, cart persistence and browser layout checks |
| BR-07 | Refresh the saved address list after the server confirms the write | `src/app/account/addresses/route.ts`, `src/features/auth/address-form.tsx` | `tests/e2e/phase3-auth.spec.ts` |

Phase 4 deferred quantity editing, server-side cart pricing and checkout.


## Phase 5 cart and pricing

| Research finding or design input | Requirement | Implementation | Verification |
| --- | --- | --- | --- |
| O-S4, O-T2 and BR-02 | Add, edit, clear, restore and review the single-kitchen cart | `src/features/cart/basket.ts`, `src/features/cart/cart-drawer.tsx`, `src/features/cart/cart-contents.tsx`, `src/app/cart/page.tsx` | `tests/e2e/phase5-cart.spec.ts` |
| O-S1, O-S2 and BR-01 | Confirm area changes and revalidate existing lines against current serviceability and availability | `src/features/discovery/location-selector.tsx`, `src/features/cart/price-cart.ts`, `src/features/cart/use-cart-price.ts` | `tests/unit/phase5.test.ts`, `tests/e2e/phase5-cart.spec.ts` |
| O-S4, O-T3 and BR-03 | Authoritative integer-paise quotes, demo charges and FIRST50 | `src/app/api/cart/price/route.ts`, `src/features/cart/contract.ts`, `src/features/cart/price-cart.ts`, `supabase/migrations/20261205000500_cravzo_cart_pricing.sql` | `tests/unit/phase5.test.ts`, `tests/e2e/phase5-cart.spec.ts`, `supabase/tests/phase5.sql` |

## Phase 6 checkout, payment and delivery

| Research finding or design input | Requirement | Implementation | Verification |
| --- | --- | --- | --- |
| O-S4, O-T3, BR-04 and BR-05 | Address selection, explicit review, simulated payment, atomic snapshots and replay | `src/features/orders/checkout.tsx`, `src/features/orders/payment.tsx`, `src/app/api/checkout/session/`, `src/app/api/payment/confirm/`, `supabase/migrations/20261205000600_cravzo_checkout_orders.sql` | `tests/unit/phase6.test.ts`, `tests/integration/phase6-db.test.mjs`, `tests/e2e/phase6-order.spec.ts` |
| O-S5, O-T3 and BR-06 | Six-stage tracking, order history and early cancellation | `src/features/orders/tracking.ts`, `src/features/orders/order-detail.tsx`, `src/app/orders/`, `src/app/api/orders/` | PostgreSQL and browser checkout tests |
| O-S1, O-S2, O-S3 and BR-07 | Zone-scoped discovery, private ownership and verified reorder | `src/app/api/restaurants/`, `src/app/api/search/`, `src/features/orders/server.ts` | `tests/integration/phase6-db.test.mjs`, `tests/e2e/phase6-order.spec.ts` |

## Hosted Phase 6 validation

| Finding or rule | Hosted behavior | Verification |
| --- | --- | --- |
| O-S4, BR-03, BR-04 and BR-05 | Saved-address checkout, authoritative totals, mock UPI and card, cash on delivery, retry, session expiry and one-order confirmation | `src/features/orders/`, `src/app/api/checkout/session/`, `src/app/api/payment/confirm/`, and the [hosted verification report](../docs/TEST_REPORT.md#phase-6-hosted-verification--6-december-2026) |
| O-S5, BR-06 and BR-07 | Receipt, persistent six-stage tracking, early cancellation, history, repriced reorder and account isolation | `src/app/orders/`, `src/app/api/orders/`, `tests/e2e/phase6-order.spec.ts`, and hosted browser/API checks |
| BR-03, BR-05 and BR-07 | Upgrade preserves legacy totals, order snapshots and RLS | `supabase/migrations/20261205000600_cravzo_checkout_orders.sql`, the legacy upgrade regression in `tests/integration/phase6-db.test.mjs`, and before/after hosted schema and catalog comparison |

## Phase 7 quality audit

| Requirement or rule | Updated implementation | Verification |
| --- | --- | --- |
| R-01, R-02, R-03 and BR-03 | `src/features/discovery/data.ts`, fresh write and price routes, and hydrated search controls | `tests/e2e/audit.spec.ts`, `tests/e2e/phase4-discovery.spec.ts`, [network and viewport measurements](../docs/PERFORMANCE_REPORT.md) |
| O-S5, BR-06 | `src/features/orders/order-detail.tsx` retries transient tracking failures | `tests/e2e/phase6-order.spec.ts` browser recovery and [hosted test evidence](../docs/TEST_REPORT.md) |
| R-08 and BR-07 | `src/features/auth/actions.ts`, Auth callback and Next.js response headers | `tests/e2e/phase3-auth.spec.ts`, `tests/e2e/audit.spec.ts`, and [hosted token and ownership checks](../docs/SECURITY_AUDIT.md) |
| R-07 and BR-05 | Hosted SQL history, catalog preservation, setup, and evidence review | [database verification](../docs/DATABASE.md#phase-7-hosted-database-verification), [release requirements](../docs/DEPLOYMENT_READINESS.md) and [REA compliance](../docs/REA_COMPLIANCE.md) |

## Smart Food Finder

| Research finding or design input | Requirement | Implementation | Verification |
| --- | --- | --- | --- |
| O-S1, O-S2, O-S3 and R-03 | Natural-language dish lookup within actual serviceable catalog records | `src/features/smart-food/parser.ts`, `src/features/smart-food/match.ts`, `src/app/api/smart-food/route.ts` | `tests/unit/smart-food.test.ts`, `tests/e2e/smart-food.spec.ts` |
| R-04 | User-initiated cart actions on matching results | `src/features/smart-food/finder.tsx`, `src/features/cart/basket.ts` | `tests/e2e/smart-food.spec.ts` |
| R-07 and R-08 | Key-free search, optional validated model interpretation, and regular-search fallback | `src/features/smart-food/provider.ts`, [Smart Food Finder](../docs/SMART_FOOD_FINDER.md) | `tests/unit/smart-food.test.ts`, `tests/e2e/smart-food.spec.ts` |


## Application audit

| Audit finding | Requirement or rule | Implementation | Verification |
| --- | --- | --- | --- |
| QA-01 and QA-02 | BR-02, BR-05 and E-05. Preserve newer cart edits during payment replay and reorder | `src/features/cart/basket.ts`, `src/features/orders/payment-cart.ts`, `src/features/orders/reorder.tsx` | `tests/e2e/phase6-order.spec.ts` reproduces both cart races on the original build and passes on the fixed build |
| QA-03 and QA-04 | R-08 and BR-07. Same-origin commands, bounded API inputs and private session cookies | `src/lib/http-request.ts`, `src/features/orders/http.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts` | `tests/unit/audit.test.ts`, `tests/e2e/audit.spec.ts`, `tests/e2e/phase3-auth.spec.ts` |
| QA-05 | R-07. Report incomplete setup accurately | `src/lib/supabase/health.ts`, `scripts/check-setup.mjs` | `tests/unit/phase3.test.ts` and read-only hosted setup check |
| QA-06 and QA-07 | R-04 and R-07. Usable cart controls, accurate loading feedback and responsive delivery | `src/features/cart/cart-drawer.tsx`, `src/features/cart/cart-contents.tsx`, `src/components/food-image.tsx`, `src/features/discovery/kitchen-grid.tsx` | `tests/e2e/audit.spec.ts` and [audit measurements](../docs/TEST_REPORT.md#ui-and-performance) |
| QA-08 | R-03. Open Smart Food Finder from regular search | `src/app/search/page.tsx` | `tests/e2e/smart-food.spec.ts` checks the destination URL and adds a matching dish to the cart on both Chromium projects |
| QA-09 | BR-06. Verify the full simulated timeline and order history | `src/features/orders/order-detail.tsx`, `playwright.config.ts` | `tests/e2e/phase6-order.spec.ts` reaches Delivered and verifies history and payment replay on both Chromium projects |
| QA-10 | R-03. Accept Finder input when the form is interactive | `src/features/smart-food/finder.tsx` | `tests/e2e/smart-food.spec.ts` returns from regular search, enters a new query and verifies the error fallback in both Chromium projects |

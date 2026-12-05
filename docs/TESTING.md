# Testing

Run `npm run check` for ESLint and strict TypeScript, `npm test` for unit and database regression tests, and `npm run build` for the production build. Use `npx playwright install chromium` before `npm run test:e2e`. The browser tests start a Next.js production build and a Supabase-compatible loopback fixture backed by disposable PostgreSQL on ports 3100 and 3101.

`npm run check:setup` reads the configured Supabase project's public health. The fixture tests and hosted readiness are reported separately in the [test report](TEST_REPORT.md).

## Phase 1 prototype cases

The retained Node test suite starts the actual HTTP handler with isolated SQLite databases and a controllable clock. Test IDs match the Phase 1 entries in [traceability](../rea-study/TRACEABILITY.md).

| Test ID | Automated coverage |
| --- | --- |
| T-01 | Zone selection, confirmation, persistence and serviceability |
| T-02 | Menus, unavailable items, normalized search and empty results |
| T-03 | Absolute quantities, integer fees and single-kitchen enforcement |
| T-04 | Stale revisions, price refresh and unavailable items at checkout |
| T-05 | Decline recovery, replay, concurrent submit and changed-body conflict |
| T-06 | Tracking milestones, session isolation, immutable orders and restart persistence |
| T-07 | Static entry points, invalid API requests and cross-origin rejection |

## Manual browser walkthrough

1. Start the app and open its homepage. Use a narrow window, then Tab through navigation, search and the delivery selector. Verify visible focus and readable layouts.
2. Change zones, search for pizza or biryani, and open a menu. Verify price, unavailable states, add, quantity controls and exact cart totals.
3. With an item in the cart, try a different kitchen and zone. Cancel first to confirm the cart stays intact, then confirm to verify the updated cart.
4. Type a fictional address. Simulate a decline, switch to approval and place the order. Verify the cart clears and the receipt shows the submitted address and total.
5. Visit Orders, reload the receipt and watch the timeline finish. Open the order URL in a private window and verify that it is unavailable there.

See [progress](../PROGRESS.md) for executed checks and evidence limits, and the [audit report](TEST_REPORT.md) for the latest regression evidence.

## Phase 6 checkout walkthrough

1. With a migrated, seeded Supabase project, open a restaurant from Home. Add a dish and review it in the drawer and full cart.
2. Go to checkout and sign in. Add or edit a fictional address for the active area, verify the bill and confirm the order review.
3. Simulate a failed card or UPI payment. Retry and approve it, then verify the receipt and the cleared cart.
4. Follow the timeline to Delivered and open the order from history. Place a separate cash-on-delivery order and cancel it before Preparing Food.
5. Reorder using the current area and review the freshly priced cart.

`npm test` verifies expiry, ownership, replay and transactional behavior against disposable PostgreSQL. Playwright follows the main workflow on desktop and mobile Chromium with the same schema behind the local Supabase HTTP fixture.

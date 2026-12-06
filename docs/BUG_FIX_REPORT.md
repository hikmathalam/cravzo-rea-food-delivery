# Phase 7 bug fixes

| Issue | Verified behavior before or during review | Fix and regression |
| --- | --- | --- |
| Tracking stalled after one failed request | A rejected poll left the same order state and scheduled no further poll. The retry control also inherited the old delay. | Polling retries after five seconds. The manual action triggers a check immediately, and successful data clears the error. Chromium aborts one poll and confirms automatic recovery to Delivered on desktop and mobile. |
| Search was interactive before hydration | Server-rendered controls accepted input before their handlers were attached. The delayed-chunk test isolates that window. | The controlled input and filter controls enable once React is ready. Chromium holds the search client chunk, then releases it and finds the intended dish. |
| Existing-email signup gave a generic error in the conflict path | The explicit duplicate response sent a retry message with no sign-in guidance. The fixture previously accepted duplicate email rows and could replace the account mapping. | Signup gives the same confirmation or sign-in guidance for the duplicate and pending-confirmation cases. The fixture preserves the original account and its display name. Browser coverage also rejects restored cookies after revocation. |
| Browser response protections were inconsistent | The initial header change set a default referrer policy that overrode the callback response policy. | A route-specific `no-referrer` rule protects auth-link URLs. The global baseline includes MIME and framing headers. Tests verify the actual redirect and cache headers. |
| Every browse request repeated the same catalog fan-out | A sample of three listing calls caused 15 upstream reads. | The public snapshot reduced the sequence to five reads. Fresh validation stays in place for transactions and is covered by the sold-out quote and unsupported-zone cases. |
| Fixture ordering did not reproduce hosted ordering | The fixture returned insertion order even when the request specified rating order. | The fixture now handles ordered query fields. The browser checks rating order and keeps the two delivery areas separate. |
| Fixed-width hero wrapped at 1920 px and checkout's edit label wrapped at 320 px | Visual Chromium samples showed a three-line hero inside the fixed-width card and a two-line action in a narrow address row. | Capped desktop hero typography. The wider viewport test checks that “Great Mood.” stays on one line. Checkout displays “Edit” with its full address-specific accessible name. |

See the [final test results](TEST_REPORT.md#phase-7-final-audit--6-december-2026).

## Files changed in this audit

- `next.config.ts`, `src/app/globals.css`, `src/app/auth/confirm/route.ts`, the cart price, catalog location and Smart Food Finder API handlers, and `src/components/shell/main-navigation.tsx`.
- `src/features/auth/actions.ts`, `src/features/discovery/data.ts`, `src/features/discovery/search-experience.tsx`, `src/features/orders/checkout.tsx`, `src/features/orders/order-detail.tsx`, and `src/features/orders/server.ts`.
- `tests/e2e/audit.spec.ts`, `tests/e2e/phase3-auth.spec.ts`, `tests/e2e/phase4-discovery.spec.ts`, `tests/e2e/phase6-order.spec.ts`, and `tests/e2e/supabase-fixture.mjs`.
- README, PROGRESS, API, database, test report, REA traceability, and the five Phase 7 reports.

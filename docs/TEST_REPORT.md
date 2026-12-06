# Cravzo test report

Audit date **5 December 2026**

The audit covered the Next.js application, its Supabase-facing routes and SQL migrations, Smart Food Finder, and the retained SQLite prototype. Functional browser tests ran in desktop and mobile Chromium against a local Supabase HTTP fixture backed by disposable PostgreSQL. The SQL regressions applied all six migrations. The hosted setup check was read-only. All orders, addresses and payment outcomes used fictional test data.

## Phase 7 final audit — 6 December 2026

| Check | Actual result |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run build` | All exit 0 on the final source. |
| `npm test` | 51 Vitest and nine Node cases passed. The two PostgreSQL integration cases cover checkout/RLS and migration from 005. |
| `npm run test:e2e` | 54 passed across desktop and mobile Chromium. Preserved the original 44 and added five cases in each browser project. |
| Fixture viewport and accessibility sweep | 105 visits across 320, 375, 390, 768, 1024, 1440 and 1920 px. Zero document overflow and zero axe violations on 15 sampled 320 px pages. Keyboard cart focus passed. The 1920 px hero retained its two-line layout. The intentional 404 was the only console error. |
| `npm audit --json` | Zero reported advisories across the locked tree. |
| `npm run db:seed` and `npm run check:setup` | Passed on the hosted database after checking seed safety. Catalog rows and purchase/event fingerprints were identical before and after. |
| Phase 7 hosted browser and API smoke | The production build on loopback rendered hosted catalog data, returned a fresh ₹285.45 cart quote and rejected anonymous order access. The real token-hash callback created an HttpOnly session. The owner could read the finished demo receipt with `private, no-store`. A second account received 404. The configured server key was absent from 54 public build assets. |
| Email and public deployment | Signup and confirmation are enabled in hosted Auth. A generated test link that sends no email exercised the callback. Its provider target did not preserve the requested local callback. Actual inbox receipt and public deployment remain pending. |

The fixture covers the home and menu journey, location changes, categories, cuisine and restaurant filters, rating order, food and restaurant search, signup and login, logout and revoked cookies, account and addresses, cart edits and switching, coupons, checkout, all mock-payment outcomes, receipt and tracking, cancellation, history, and reorder. Some negative payment cases also run in PostgreSQL integration rather than the browser. Phase 6 below records the earlier full purchase journey against hosted Supabase. Phase 7 reused existing synthetic accounts and a finished receipt.

The first Phase 7 browser run caught a global referrer policy overriding the confirmation route, missing sort behavior in the fixture and ambiguous locators in two new cases. The final run verified the corrected route headers, fixture behavior and precise assertions. See [bug fixes](BUG_FIX_REPORT.md), [security](SECURITY_AUDIT.md) and [performance](PERFORMANCE_REPORT.md).

## Phase 6 hosted verification — 6 December 2026

The production Next.js build ran on loopback against the linked hosted Supabase project. Verification used two isolated synthetic Auth accounts, fictional addresses and simulated payments. Email confirmation was set when provisioning the accounts. Email delivery was outside this test.

| Case | Expected | Actual |
| --- | --- | --- |
| Upgrade from 005 | Extend the two stored totals without dropping columns or changing old receipts | Local regression preserved both column identities, a dependent index, legacy totals, snapshots, timestamps and events. Hosted 006 applied once after a one-file preview and an empty-table check. |
| Home to checkout | Hosted catalog, sign-in, saved address and server quote | Live browser opened Spice Junction, added Garden Biryani, signed in, saved and edited its address, selected it and received a ₹285.45 quote. |
| Failed payment and duplicate confirmation | Cart survives failure. Confirming twice returns one receipt | Card decline and retry passed. A browser confirmation overlapping an API confirmation returned one order ID. The cart cleared on success. |
| UPI, coupon and cash | Mock methods use the authoritative totals and receipt payment status | The UPI receipt used the ₹473.40 FIRST50 quote. Cash on delivery recorded `cash_due`. |
| Expiry and cancelled payment | Neither terminal session can create an order | Approval after cancellation returned `cancelled`. A backdated synthetic session returned `expired` through the hosted API. |
| Tracking and order history | Stages survive refresh, logout/login and restart. Early cancellation is terminal | All six stages, the receipt and history persisted. Reorder used the current catalog. Early cancellation stayed terminal and late cancellation returned HTTP 409. |
| Input and pricing | Invalid quantity, PIN, address, coupon and review are rejected | Hosted routes rejected those inputs. A forged grand total returned `PRICE_CHANGED`. |
| Ownership and direct writes | Anonymous and foreign-account operations are rejected and customer writes are denied | Tested anonymous HTTP 401, foreign order/payment HTTP 404, RLS exclusion and direct payment-status and subtotal updates rejected with PostgreSQL 42501. |
| Preservation and secrets | RLS stays enabled, catalog rows match, and the server key stays out of public assets | All 12 tables still have RLS. Catalog and pricing row snapshots matched exactly. Public build assets did not contain the configured server key. |

`npm run db:seed`, `npm run check:setup`, `npm run lint`, `npm run typecheck` and `npm run build` passed. `npm test` passed 51 Vitest cases and nine Node tests. The separate fixture run passed all 44 Playwright cases on desktop and mobile Chromium. A final hosted query found two synthetic accounts, three unique receipts, and five payment sessions, including one cancelled and one expired session.

## Final submission verification — 5 December 2026

The submission rerun used Node.js 26.13.1. Hosted readiness and disposable verification are shown separately.

| Check | Actual result | Status |
| --- | --- | --- |
| `npm ci` | Installed 377 packages from the lockfile in an empty temporary directory | Pass |
| `npm audit --omit=dev` | Registry reported zero production dependency advisories | Pass |
| `npm run lint` and `npm run typecheck` via `npm run check` | Both exited 0 | Pass |
| `npm test` | 51 Vitest tests and eight Node tests passed. The PostgreSQL integration applied all six migrations | Pass |
| `npm run build` | Standalone Next.js production build exited 0 | Pass |
| `npm run test:e2e` | 44/44 desktop and mobile Chromium cases passed on rerun with the loopback fixture and the optional provider disabled | Pass |
| `npm run db:seed -- --dry-run` | Validated eight restaurants, 40 items, eight categories, four zones and local image paths | Pass |
| Seed command twice on migrated disposable PostgreSQL | Both calls succeeded through a loopback RPC adapter. Row counts, an edited catalog item, profile, address, payment and order snapshot remained unchanged | Pass locally |
| `npm run check:setup` with the loopback fixture | Exit 0 and HTTP 200 from the app health route | Pass locally |
| `npm run check:setup` with the configured hosted project | Auth responded. The catalog or pricing schema is missing or incomplete. Exit 1 | Blocked |
| Publication candidate | A disposable Git index staged 189 files. It excluded real environment files and private evidence captures. The whitespace, local-link and credential scans passed. Existing Git history was absent in this workspace. | Pass for staged candidate |
| Clean staged production smoke | Lint, TypeScript and production build passed without credentials. The homepage returned HTTP 200 with the local preview. Health returned HTTP 503 with the expected unconfigured status. | Pass locally |
| Browser screenshots | Captured Home, rule-based Finder results and a mobile restaurant menu from the local build | Captured |

The initial rerun exposed a full disk that prevented Chromium from writing two traces. Smart Food Finder also dropped text entered before its controlled field was ready when returning from regular search. The input now enables after React attaches its handlers. Removing the temporary package copies and a regenerable build cache freed disk space. The complete browser rerun passed with the journey assertions intact.

## Earlier application audit results

| Command | Expected result | Actual result | Status |
| --- | --- | --- | --- |
| `npm run lint` | ESLint exits successfully | Exit 0 | Pass |
| `npm run typecheck` | Strict TypeScript reports no errors | Exit 0 | Pass |
| `npm test` | Unit, prototype API and migration regressions pass | 51 Vitest tests, seven SQLite HTTP tests, and one PostgreSQL integration suite passed | Pass |
| `npm run build` | Next.js produces a production build | Exit 0 | Pass |
| `npm run test:e2e -- --workers=2 --timeout=60000` | Browser journeys and audit regressions pass in both projects | 44 tests passed | Pass |
| `npm run check:setup` | Hosted Auth, database schema, and required catalog data are available | Hosted Auth responded. The catalog or pricing schema is missing or incomplete. Exit 1 and production health HTTP 503 with `schema_missing` | Blocked on hosted setup |
| `npm run db:seed -- --dry-run` | The local seed and image references validate | Eight restaurants, 40 items, eight categories and four zones validated | Pass |
| `npm audit --omit=dev --json` | Inspect installed production dependencies for reported vulnerabilities | Zero registry advisories reported for the production dependency tree | Pass |

## Functional cases

| Test case | Expected | Actual | Status |
| --- | --- | --- | --- |
| Home and restaurant listing | Home renders and nearby locations link to their kitchens | Both Chromium projects loaded discovery and opened its restaurant links | Pass |
| Location selection | The zone persists and results change with serviceability | Surathkal selection persisted after reload. Changing areas required confirmation before clearing a nonempty cart | Pass |
| Food categories and filters | Categories scope results and filter combinations update the listing | Pizza opened the filtered listing. The six restaurant filters combined and cleared successfully | Pass |
| Search and Smart Food Finder | Matching and empty states work, and an error offers recovery | Dish and kitchen search, suggestions, category filters, debounce, retry, database-backed Smart Finder and regular-search fallback passed locally | Pass |
| Restaurant menus | The selected kitchen shows item images, diet, price and availability | Loaded menus exposed item details and supported menu search. A simulated missing image used the local fallback | Pass |
| Add to cart, quantity and reload | Add and quantity controls update the count and bill, and reload preserves contents | Add, increase, decrease, remove, clear, cart drawer, full cart and reload passed | Pass |
| Restaurant switching and stale reorder | Replacement is confirmed, and concurrent edits survive a delayed reorder | Cancellation preserved the original cart. Accepting replacement changed the kitchen. A second-tab quantity change survived the delayed reorder | Pass |
| Coupons and bill calculations | FIRST50 applies at the required minimum and the bill uses the server quote | Unit tests covered valid and invalid coupons, discounts, fee thresholds and half-paise rounding. Chromium showed the expected bill and removed the discount when the cart dropped below the minimum | Pass |
| Registration, login and logout | Confirmation, immediate signup, login failure, login success and logout behave as specified | The HTTP fixture and browser tests exercised all paths. Logout returned the browser to sign-in | Pass |
| Delivery address and checkout | A signed-in shopper can add and edit a matching address and must confirm the bill | The browser journey saved and edited the address, reviewed the bill and reached payment after confirmation. PostgreSQL rejected stale prices, unavailable items and changed addresses | Pass |
| Successful and failed mock payments | Failure retains the cart, retry works, and approval creates a receipt | Simulated card failure and retry worked. Successful approval and confirmed cash on delivery created orders. The matching cart cleared afterward | Pass |
| Duplicate payment and old payment revisit | Repeat approval returns one order ID and an old payment cannot erase a new cart | Parallel HTTP confirmations returned the same order ID. Revisiting that payment preserved an identical newer cart | Pass |
| Tracking, cancellation, history and reorder | Tracking advances through six stages, early cancellation ends progress, and reorder is freshly priced | Chromium reached Delivered and opened the receipt from history. Early cancellation persisted after reload. The SQL suite blocked late cancellation. Reorder rebuilt the cart from current data | Pass |

## Security cases

| Test case | Expected | Actual | Status |
| --- | --- | --- | --- |
| Supabase secret exposure | The configured server key is absent from client-visible code and responses | Checked 54 public build files and 155 client-visible browser responses against the configured secret. No match | Pass |
| Git environment rules | Private environment files are ignored and the example is trackable | `git check-ignore` verified `.env`, `.env.local`, `.env.staging` and `.env.production.local` using the project rules in a disposable Git repository | Pass for rules |
| Row Level Security and ownership | Customer roles can read owned records and cannot write payment statuses directly | The applied SQL tests verified RLS on 12 tables, foreign-user read exclusion and blocked direct status mutation. Browser/API cases returned 404 for another user's order commands | Pass in fixture |
| Protected pages and APIs | Anonymous shoppers are sent to login or receive HTTP 401 | Production browser smoke redirected `/account`, `/checkout`, `/orders` and both dynamic detail pages. Their streamed redirects contained no private page content. Fixture APIs rejected anonymous requests | Pass |
| Origin, input and body limits | Foreign-origin, invalid JSON, invalid quantity, wrong media type and oversized inputs are rejected | The location command returned 403 for a foreign origin. Browser and unit checks verified 400, 413 and 415 cases | Pass |
| Client-provided prices | Browser prices have no authority | Forged amounts were rejected at the quote API boundary. A restored cart's stale local amount was ignored and checkout calculated its bill from locked database rows | Pass |
| Duplicate order creation | Concurrent approval cannot create two orders | PostgreSQL and concurrent HTTP requests replayed the same order ID. History contained one order for the approval | Pass |
| Session cookies and error redaction | The browser cannot read session cookies or private upstream error details | Browser cookies were HttpOnly and SameSite=Lax. An upstream error containing a dummy secret returned a generic HTTP 503 | Pass |

## UI and performance

| Test case | Expected | Actual | Status |
| --- | --- | --- | --- |
| Responsive layouts and navigation | Main pages remain usable at 375, 768, 1024 and 1440 px | Browser width checks, navigation, and screenshot inspection found no page overflow in the sampled public or order journeys | Pass |
| Accessibility and keyboard | The visible cart label matches the spoken control name and keyboard users can open and dismiss the drawer | Baseline axe flagged the cart label. After correction, the automated WCAG 2/2.1 A and AA scans reported zero violations across nine public and four signed-in page views. Escape returned focus to the cart control | Pass in sampled views |
| Images | Hero and sample assets load and missing photos show a fallback | The hero loaded through Next.js responsive image optimization. The seed dry run verified image paths. Chromium verified the fallback on an intentionally failed photo | Pass |
| Loading, empty and error states | Search and checkout communicate pending, empty and failed states | Search pending and retry, empty cart and history, no-match and catalog fallback states appeared in browser checks. Cart and checkout now show a loading message while the saved cart hydrates | Pass |
| Console | Normal journeys avoid browser console and JavaScript errors | No errors were collected in the 13 sampled views or the keyboard audit test | Pass in sampled views |
| Hero image transfer | Small viewports download fewer bytes | At device scale 1, the WebP response dropped from 327,772 bytes to 18,538 at 375 px and 44,930 at 1440 px. [Next.js Image component](https://nextjs.org/docs/15/app/api-reference/components/image) | Pass |
| Speculative navigation and rerenders | Large link grids avoid unnecessary background navigation and cart metadata edits avoid unrelated header updates | At 1440 px, unique pre-click navigation routes observed over 2.2 seconds dropped from seven to three. Header subscription now selects the cart quantity, so same-count cart edits keep the same snapshot value | Pass |
| Dependencies | Retain dependencies used by application code, build configuration or tests | Reviewed all direct packages against their use. Each had an active consumer. The audit browser test uses the lockfile's existing axe-core installation | Pass |

## Bugs found and fixed

| ID | Before the fix | Change and verified result |
| --- | --- | --- |
| QA-01 | Revisiting an approved payment erased a later cart with identical items | Basket changes get a revision. Checkout links the payment to the confirmed revision in the tab. Reopening an approved payment preserved a newer cart |
| QA-02 | A delayed reorder overwrote edits made in another tab | Reorder checks the cart snapshot again before replacing it. The browser retained both items and showed a review message |
| QA-03 | A location change accepted a mismatched origin, and Next.js JSON commands read bodies without an application limit | Mutating handlers now enforce origin and streamed byte limits. The pre-fix origin request returned 200. The recheck returned 403, and an oversized request returned 413 |
| QA-04 | The session cookies used the Supabase browser-readable default | The server auth client and refresh middleware set HttpOnly and SameSite=Lax. Cookie attributes passed in both browser projects |
| QA-05 | An empty catalog or missing pricing rows could be reported as connected | Readiness requires an active restaurant, menu data and every required pricing rule. The added fixture tests return `data_missing` for incomplete seed data |
| QA-06 | Axe flagged the cart's accessible label, and a saved cart initially rendered an empty state while hydrating | Separated the cart label and count in the markup and added hydration loading states. Axe and keyboard checks passed |
| QA-07 | Every viewport downloaded the same large hero, and visible cards prefetched unused kitchen routes | Responsive WebP delivery, deferred card prefetching and a count-only header subscription reduced measured transfers and background requests |
| QA-08 | The Search page stayed open after the Smart Food Finder link received a successful client navigation response | The link now opens the Finder directly. Both Chromium projects verified the destination URL, matched a catalog dish, and added it to the cart |
| QA-09 | The full checkout browser test ran out of its 30-second budget while the simulated order was still in transit | The checkout journey has a 60-second test budget, and Playwright uses two workers for the shared local servers. Both Chromium projects verified Delivered, history, and payment replay |

## Remaining limitations

- Hosted checkout and deployed RLS were verified on 6 December. Actual email delivery and the public web deployment remain outside the browser test. [Database setup guide](DATABASE.md)
- The earlier submission audit verified ignore rules in an isolated Git index. The hosted Phase 6 backup is under the Git-ignored `data/` directory.
- Browser results cover Chromium desktop and mobile emulation. Automated axe checks and a keyboard walkthrough covered the sampled pages. Physical-device, Safari, Firefox and manual screen-reader testing remain outside these results.
- Payments, order tracking and provider responses in the tests were simulations. The hosted model integration was not exercised.

See [progress](../PROGRESS.md) and [REA traceability](../rea-study/TRACEABILITY.md) for the matching implementation and regression evidence.

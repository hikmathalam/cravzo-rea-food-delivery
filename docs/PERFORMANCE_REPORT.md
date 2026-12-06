# Phase 7 performance and responsive audit

Measured 6 December 2026 with Chromium against a production Next.js build using the loopback Supabase fixture. Both runs began the listing sequence with a cold catalog cache. The request counter observed Data API GETs to the five public catalog tables. Durations below describe one local sample in each run.

| Measurement | Before | After |
| --- | ---: | ---: |
| Catalog table reads across three sequential `GET /api/restaurants` calls | 15 | 5 |
| Elapsed time for the same three local calls | 156 ms | 57 ms |
| Catalog reads for one authoritative cart quote | 5 | 5 |
| Encoded mobile hero at 375 px | 18,538 B | 18,538 B |
| All emitted fixture client JS chunks, raw | 1,073,052 B | 1,073,264 B |

The warm browsing requests reuse a validated Supabase snapshot with 30-second revalidation. Cookie and session reads stay outside the shared cache. A warm catalog can briefly show older availability. Cart quotes, delivery area writes, Smart Food Finder and checkout or reorder validation read current rows. Checkout still locks and verifies prices in PostgreSQL. The shell waits for navigation intent instead of prefetching its top-level links. Existing responsive hero optimization, lazy food images and search debounce remain in use.

The production build reported 103 kB shared first-load JavaScript and 114 kB for Home. Total emitted raw bytes include all routes. The small increase includes the new recovery and hydration code.

Before and after the changes, Chromium visited 15 route or population states at 320, 375, 390, 768, 1024, 1440 and 1920 px, for 105 visits per run. The matrix covered home, listing, menu, search, Finder, login, signup, empty and filled cart, account, checkout, payment, order list, order detail and expected 404. Neither run had document overflow. Axe reported zero WCAG A/AA violations across the 15 sampled 320 px pages. The cart dialog restored focus after Escape. The only console error was the expected HTTP 404 visit. The final sweep waited for loaded search, account, checkout, payment and order content before measuring. Visual review identified a wide-screen headline wrap and the narrow checkout edit label. The loading pulse uses the existing reduced-motion-safe utility. These measurements cover Chromium, and include no Lighthouse score, field Core Web Vitals, or public Vercel timings.

To repeat the responsive assertions, run `npm run test:e2e`. To repeat the local measurements in this workspace, allow the fixture suite to build `.next-test`, stop servers on ports 3100–3101, and start from a cold test data cache. Run `node data/phase7-audit/measure.mjs final`. The Git-ignored directory holds the measurement script and the baseline and final JSON reports. The script activates the production fixture, counts catalog GETs, samples the loaded mobile hero and scans the viewport matrix.

# Observations

Research date: 4 December 2026. Evidence IDs link to the [source log](evidence/README.md).

## Reference implementation

| Finding | Evidence | Cravzo interpretation |
| --- | --- | --- |
| O-T1. The README presents Tezly as an independently branded Blinkit-inspired quick-commerce project with fictitious operational data. | T1 | Adopt the study-to-requirements method and independent branding. |
| O-T2. Tezly uses React/Next.js routes with shared domain modules. Its architecture describes location resolution, cart pricing, payment and order polling endpoints, plus separate search and AI modules. | T2 | Keep HTTP, domain and storage boundaries. Choose a smaller local stack and original REST contracts. |
| O-T3. Tezly documents Supabase Postgres migrations for schema, functions and access rules. Its catalog and per-store inventory feed authoritative prices, while payment sessions, order lines and events support the later stages. | T2, T3, T6 | Use independent relational storage, server totals, transactional order snapshots and session ownership. |
| O-T4. Tezly documents install, environment setup, migrations, seed, setup checks and a manual order walkthrough. Its package uses Vitest. Setup names pricing, simulated order and agent-loop tests. | T4, T5 | Provide reproducible local setup, a smoke journey and dedicated rule/integration tests. |
| O-T5. Tezly documents cart reconciliation on location changes and continued operation without an AI key. | T2, T4 | Make cart changes explicit and keep Cravzo search fully local. |

The review used repository files exposed by the web tool. The shell Git request failed to connect, and the Vitest configuration was unavailable through direct fetch. The public pricing module corroborated server-side fee and quantity rules. API handlers, other source modules and test results were unverified.

## Swiggy food delivery

| Finding | Confidence and evidence |
| --- | --- |
| O-S1. The public homepage has a delivery-location input and invites visitors to search for restaurants or items. | Direct page text, S1 |
| O-S2. Hyderabad's public food-delivery page lists restaurants. Restaurant-menu evidence includes categorized dishes and an outside-delivery-area state. | Direct public page text, S2 and S3. |
| O-S3. The public search page exposes a field for restaurants and food. Swiggy's guide describes searches by dish and restaurant. | Direct page text, S4, with first-party guidance S6 |
| O-S4. The public empty checkout shows account, delivery address and payment stages. Swiggy's guide describes adding menu items and reviewing address and payment before placing an order. | Direct empty state, S5, with first-party guidance S6 |
| O-S5. Swiggy describes tracking after placement, including preparation and delivery progress. Its public Incognito Mode announcement references order history in the ordinary experience. | First-party descriptions, S6, S7, S8 |

The web tool exposed page text and indexed excerpts. In-page search results, cart add or quantity interactions, signed-in checkout, payment, tracking and account history were not exercised. Real serviceability, prices, fees, ranking rules, payment rules and order states were not inferred from these samples. See the [edge-case list](EDGE_CASES.md) for Cravzo's chosen rules.

The submission review added existing screenshots of public entry points, category cards, a Mangaluru listing and the footer. These support the visible discovery patterns in O-S1 and O-S2. The [evidence log](evidence/README.md#submission-review--5-december-2026) records their provenance limits and excludes captures with account, cart or delivery address information.

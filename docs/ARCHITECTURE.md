# Architecture

Cravzo’s submission application is a Next.js 15 App Router project. Server Components render the catalog and protected pages. Client components handle interaction and cart persistence. Route handlers validate commands and call Supabase. The PostgreSQL migrations own access rules, purchase snapshots and the transactional order lifecycle.

```mermaid
flowchart LR
  Browser["Browser UI"] --> App["Next.js pages and route handlers"]
  Browser --- Basket["Local cart storage"]
  App --> Auth["Supabase Auth"]
  App --> Catalog["Public active catalog and pricing"]
  App --> Orders["Authenticated reads and server-only command functions"]
  Catalog --> DB[("Supabase PostgreSQL")]
  Orders --> DB
  App -.-> AI["Optional query interpreter"]
```

| Layer | Implementation |
| --- | --- |
| UI | `src/app/`, `src/components/` and feature components. The active demo zone persists in a same-origin cookie. |
| Catalog | `src/features/discovery/` scopes current restaurants and menus to the zone. Loopback can show a labeled static preview when the configured data service is unavailable. |
| Auth | `src/features/auth/`, `src/middleware.ts` and `src/lib/supabase/` handle email/password Auth, cookie refresh, safe return paths and server-verified identity. |
| Cart | `src/features/cart/` persists cart intent with revisions and computes authoritative server quotes with current menu and rule rows. |
| Orders | `src/features/orders/` verifies the shopper and uses database functions for session creation, mock payment, cancellation and reorder. |
| Finder | `src/features/smart-food/` parses queries into filters and matches only actual eligible catalog rows. An optional server-side provider can interpret queries. |
| Data | `supabase/migrations/` manages keys and relationships, RLS, restricted functions, immutable snapshots and append-only events. |

The active cart contains one restaurant. At checkout the address must belong to the shopper and match the active delivery zone. The server compares the reviewed quote with current prices at session creation. Payment confirmation locks the session and revalidates the address, restaurant, availability and bill before it inserts the order and consumes the session. A repeated successful confirmation returns the existing order. The browser clears the corresponding cart revision after success.

Order reads derive due events from elapsed server time and persist them in order. The tracking page polls for the next server result. A cancelled order stays cancelled. Customers can read records they own, while sensitive writes require the command functions or RLS-controlled address operations. Responses redact upstream internal errors. See the [database](DATABASE.md), [API reference](API.md) and [Smart Food Finder guide](SMART_FOOD_FINDER.md).

## Retained Phase 1 prototype

`node src/server.js` starts the original loopback Node HTTP and SQLite implementation. The hash-route UI in `src/prototype-assets/` uses its own JSON API and SQLite-backed sessions, carts and orders. `src/store.js` owns pricing and checkout transactions, `src/schema.sql` and `src/seed.js` define its data, and `test/api.test.js` tests the HTTP boundary. The [REA API design](../rea-study/API_DESIGN.md) preserves the initial contract. The Next.js submission and Vercel deployment use Supabase.

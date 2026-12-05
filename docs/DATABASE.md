# Database and authentication

The Next.js app uses Supabase PostgreSQL. Money is stored in integer INR paise. The schema covers the public catalog, authenticated users' addresses, payment sessions and immutable order receipts.

## Apply migrations

Install the Supabase CLI v3 and run the following commands from the Cravzo root. If the directory already has Supabase project configuration, skip initialization. Use only the authorized project. Confirm the target and planned versions in the dry run before applying changes.

```sh
supabase init
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --remote --dry-run
supabase db push --remote
supabase migration list --remote
```

The CLI records migrations in version order. See the [Supabase migration workflow](https://supabase.com/docs/guides/deployment/database-migrations).

| Version | Effect |
| --- | --- |
| [000100](../supabase/migrations/20261205000100_cravzo_schema.sql) | Creates 12 tables with constraints, keys and indexes |
| [000200](../supabase/migrations/20261205000200_cravzo_permissions.sql) | Adds profile creation, RLS, constrained grants and receipt protections |
| [000300](../supabase/migrations/20261205000300_cravzo_seed_rpc.sql) | Adds the service-role catalog seed function |
| [000400](../supabase/migrations/20261205000400_cravzo_catalog_discovery.sql) | Adds catalog visibility fields and a seed wrapper for discovery metadata |
| [000500](../supabase/migrations/20261205000500_cravzo_cart_pricing.sql) | Registers pricing rows and public read access for the active rates and fees |
| [000600](../supabase/migrations/20261205000600_cravzo_checkout_orders.sql) | Adds atomic checkout and payment commands and six-stage order tracking |

For a disposable Supabase CLI stack with Docker available, run `supabase init` if needed, `supabase start`, `supabase db push --dry-run`, `supabase db push` and `supabase status`. On CLI v3 the commands without `--remote` target the local stack. Use the local API origin, publishable key and secret key printed by the CLI. The [loopback test fixture](SETUP.md#full-loopback-demo-with-disposable-data) is a separate Docker-free option with disposable data. See the [Supabase API key guide](https://supabase.com/docs/guides/getting-started/api-keys).

## Seed the catalog

Copy [the environment example](../.env.example) to `.env.local`. Set the project API origin, `sb_publishable_` key, and server-only `sb_secret_` key for the same Supabase project. Use the exact browser origin for `NEXT_PUBLIC_APP_URL`. API keys and database migration credentials have distinct roles.

```sh
npm run db:seed -- --dry-run
npm run db:seed
npm run check:setup
```

The dry run validates the local seed and image paths without a database request. The live script invokes `seed_demo_discovery` with the server key. It inserts four zones, eight categories, eight fictional restaurants, 40 dishes and their mappings. Stable IDs make repeat runs safe. The seed preserves existing records and fills missing discovery metadata for its demo IDs. An identifier conflict rolls back the seed transaction. Existing profiles, addresses, payment sessions and order receipts stay intact.

Images are stored in `public/food/`. The UI and database use `/food/fallback.webp` as the local fallback. The seed also retains the legacy Phase 3 ₹35 rule. Phase 5 cart pricing uses seven distinct `cart-*` rules and defaults to ₹30 delivery, free delivery from ₹499, ₹5 platform fee, ₹10 packaging, and a simulated 5% tax on food subtotal after discounts. The demo code `FIRST50` gives ₹50 off a subtotal of at least ₹299. These are Cravzo simulation values.

## Configure email authentication

Enable email/password Auth in Supabase. Set the Site URL to the app's exact origin and add the full `/auth/confirm` URL to the allowed redirects. When using local Supabase CLI, set the local Auth site and redirect URLs in the generated project configuration before testing the email flow.

Keeping email confirmation enabled uses the Auth confirmation step. Cravzo accepts the PKCE code on the originating browser. To support confirmation across browsers, use a template that supplies a token hash, for example the following Confirm signup link.

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email">Confirm email address</a>
```

The profile trigger creates one profile per Auth user. When confirmation is disabled, signup creates the session immediately. Configure actual email delivery separately for a hosted demo. See the [Supabase Auth redirect guide](https://supabase.com/docs/guides/auth/redirect-urls).

## Data and access

| Data | Tables and access |
| --- | --- |
| Active catalog | `delivery_zones`, `restaurants`, `restaurant_delivery_zones`, `categories`, `menu_items`. Public reads honor RLS and active flags. Menus retain an availability field for sold-out dishes. |
| Shopper | `profiles`, `addresses`. Users can read their own records and manage their addresses under active-zone and ownership rules. |
| Pricing | `pricing_rules`. The application reads the exposed active pricing fields. Authorized database administrators manage rules. Amounts use `amount_paise` and rates use basis points. |
| Checkout and history | `payment_sessions`, `orders`, `order_items`, `order_events`. Private reads are scoped to the owner. Clients have no direct mutation grant for payment or order status. |

Payment confirmation locks applicable rows and rechecks the address, availability and current bill. Consumption of an approved or COD session and creation of the associated order, lines and first event are atomic. Orders store address, item and price snapshots. Timeline events are appended from elapsed server time, and cancellation is allowed only before Preparing Food. The stage interval is captured for each order. Configure it with `ORDER_SIM_SECONDS` (default 30 seconds). Payment sessions expire after 15 minutes.

## Readiness and SQL regression

`npm run check:setup` and `GET /api/health` inspect the supplied public credentials, Supabase Auth and current catalog and rule rows. `schema_missing` indicates absent tables or fields. `data_missing` indicates missing active catalog data or required pricing rules. A connected result verifies these public probes. Confirm the server key and the private workflow separately with a demo order.

`npm test` applies all six migrations from scratch in disposable PostgreSQL and executes the RLS and checkout regressions. On a disposable Supabase CLI stack with all migrations applied and data seeded, use the database connection string from `supabase status` to run the standalone regression SQL.

```sh
psql -v ON_ERROR_STOP=1 "YOUR_LOCAL_POSTGRES_CONNECTION_STRING" -f supabase/tests/phase3.sql
psql -v ON_ERROR_STOP=1 "YOUR_LOCAL_POSTGRES_CONNECTION_STRING" -f supabase/tests/phase5.sql
```

## Phase 1 SQLite prototype

The retained prototype creates `data/cravzo.sqlite` with foreign keys and transactional seed initialization. `src/schema.sql` defines zones, restaurant mappings, menus, sessions, carts, order headers and lines. Session ownership and a unique idempotency pair keep orders isolated. Snapshot prices stay fixed while live menu prices can change. Start a separate prototype database by setting `CRAVZO_DB_PATH` to an unused path. The [data model study](../rea-study/DATA_MODEL.md) records the historical and current relationships.

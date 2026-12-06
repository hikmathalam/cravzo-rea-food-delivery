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

## Discovery and cart schema contract

Public reads filter on `is_active`. The application also requires these fields from the active rows.

| Table | Required fields |
| --- | --- |
| `delivery_zones` | `id`, `slug`, `name` |
| `restaurants` | `id`, `slug`, `name`, `description`, `cuisine`, `locality`, `rating`, `eta_minutes`, `image_path`, `is_pure_veg`, `is_open`, `price_for_two_paise`, `offer_text` |
| `restaurant_delivery_zones` | `restaurant_id`, `zone_id`. The composite key links an active restaurant to an active zone. |
| `categories` | `id`, `slug`, `name`, `sort_order`, `image_path` |
| `menu_items` | `id`, `restaurant_id`, `category_id`, `slug`, `name`, `description`, `price_paise`, `image_path`, `is_available`, `is_vegetarian`. Foreign keys link each item to its restaurant and category. |
| `pricing_rules` | `code`, `amount_paise`, `rate_basis_points` |

A menu item is eligible for a quote only when it is available in an open restaurant that serves the chosen zone. Seeding invokes the service-only discovery function and the base catalog function in one transaction. The pricing engine requires the seven codes below.

| Code | Default |
| --- | --- |
| `cart-delivery` | 3,000 paise |
| `cart-free-delivery-minimum` | 49,900 paise |
| `cart-platform` | 500 paise |
| `cart-packaging` | 1,000 paise |
| `cart-simulated-tax` | 500 basis points |
| `cart-first50-minimum` | 29,900 paise |
| `cart-first50-discount` | 5,000 paise |

The private path uses the remaining six tables. Profiles and addresses reference Auth users, and addresses also reference zones. Payment sessions reference shoppers and restaurant–zone assignments. An order references its matching payment session and stores the purchase snapshot. Order items link the order to menu items from the same restaurant, and order events reference that order. Field definitions and function signatures are in the [base schema](../supabase/migrations/20261205000100_cravzo_schema.sql), [permissions and integrity functions](../supabase/migrations/20261205000200_cravzo_permissions.sql) and [checkout migration](../supabase/migrations/20261205000600_cravzo_checkout_orders.sql).

## Missing schema on an existing project

Start with the linked project's history and a read-only check of the objects. The Auth settings endpoint can respond even when the database shape required for discovery is incomplete.

```sh
npx --yes supabase@3.5.0 migration list --remote
npx --yes supabase@3.5.0 db query --remote --read-only "select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name in ('restaurants','menu_items','categories','pricing_rules') order by table_name, ordinal_position"
```

Compare table definitions, constraints, functions, triggers, grants and policies with the checked-in SQL before marking an unrecorded version as applied. When a base schema is already present, rerunning its original `CREATE TABLE` files over it will fail.

On 6 December 2026, the linked Cravzo schema matched versions `20261205000100` through `20261205000300` and the history was empty. After verifying that match, the recovery recorded those versions with the command below.

```sh
npx --yes supabase@3.5.0 migration repair 20261205000100 20261205000200 20261205000300 --status applied --remote
```

The recovery used a temporary CLI work directory containing the existing link metadata and only migrations 001–005. Run these commands in such a workspace when intentionally limiting the scope to Phase 5. The preview must show only the two pending files below. A push from the full project directory also considers the Phase 6 migration.

```sh
npx --yes supabase@3.5.0 --workdir PATH_TO_PHASE5_WORKDIR db push --remote --dry-run
npx --yes supabase@3.5.0 --workdir PATH_TO_PHASE5_WORKDIR db push --remote
```

1. `20261205000400_cravzo_catalog_discovery.sql` adds `restaurants.is_pure_veg`, `is_open`, `price_for_two_paise`, `offer_text`, `menu_items.is_vegetarian` and `categories.image_path`. It creates the service-only `seed_demo_discovery(catalog jsonb)` wrapper around `seed_demo_catalog(catalog jsonb)`.
2. `20261205000500_cravzo_cart_pricing.sql` adds `pricing_rules.rate_basis_points`, the rule checks, restricted public reads and the seven active pricing records.

After Phase 5, run `npm run db:seed -- --dry-run`, `npm run db:seed`, and `npm run check:setup` from the Cravzo root. A current environment must use the exact configured browser origin when verifying the cart.

The hosted catalog recovery ended at version 005. The subsequent checkout upgrade is recorded below.

## Phase 6 hosted checkout migration

Migration [20261205000600](../supabase/migrations/20261205000600_cravzo_checkout_orders.sql) was recorded on the linked Supabase project on 6 December 2026. It requires PostgreSQL 17 or newer. The hosted target was PostgreSQL 17.12.

Before the push, migration history contained 001–005. PostgreSQL showed no payment sessions, orders, order items or order events. Both legacy totals were stored-generated columns based on subtotal and delivery fee, and the generated expression was each column's only catalog dependency. The dry run listed only migration 006. Versions 001–005 stayed intact.

The migration uses `ALTER COLUMN … SET EXPRESSION AS` for both totals. It preserves their column identities while adding discounts, tax, packaging and platform charges to the formula. The new charges have zero defaults, so older receipts retain their original totals. PostgreSQL may rewrite both tables to recalculate stored values. A five-second lock timeout bounds the wait to acquire a conflicting lock. Status and event checks expand inside the same transaction. Existing four-stage timelines remain readable. New checkout uses the six-stage model. [PostgreSQL 17 ALTER TABLE reference](https://www.postgresql.org/docs/17/sql-altertable.html)

### Backup and recovery

- The Git-ignored `data/phase6-backup/` directory contains the pre-change schema inventory, a logical snapshot of the public catalog and pricing tables, the dry-run plan, and the migration checksum. The snapshot excludes credentials and customer records. Keep migration files 001–005 with this snapshot.
- For a future target, collect schema metadata and counts, inspect dependencies, and verify a suitable Supabase backup or take an authorized logical dump when there are existing payment or order rows. Obtain approval before applying changes that could affect those rows. [Supabase backup and restore](https://supabase.com/docs/guides/platform/backups)
- If the SQL fails before commit, let PostgreSQL roll back the transaction. Verify the generated expressions, constraints and migration history before retrying. If the CLI disconnects, confirm the database state and whether 006 was recorded.
- After a successful commit, preserve the payment sessions and receipts and correct any defect with a forward migration. Restoring a backup or reverting payment schema after new orders are accepted requires a separate recovery decision.

The local upgrade regression preserved both column identities, a dependent index, legacy totals, snapshots and tracking events. Hosted verification found matching catalog records before and after the migration and seed, and RLS on all 12 tables.

## Phase 7 hosted database verification

The 6 December audit found migration versions 001–006, 12 application tables with RLS, 16 policies, 18 validated foreign keys and 36 valid indexes. All 8 restaurants, 40 menu items, 8 categories, 4 zones and 7 active cart rules were present. Payment and receipt totals matched, and each approved session was linked to at most one order. The synthetic QA records remain in the existing database.

The operator compared catalog data to the pre-Phase-6 snapshot and checked the seed's insert-on-conflict and missing-field paths before reseeding. A read-only snapshot after `npm run db:seed` matched the catalog and the fingerprint of historical orders, items, events and sessions. `npm run check:setup` passed. No migration was required during the Phase 7 audit. See the [release verification](DEPLOYMENT_READINESS.md) for Auth URL and SMTP steps.

## Phase 1 SQLite prototype

The retained prototype creates `data/cravzo.sqlite` with foreign keys and transactional seed initialization. `src/schema.sql` defines zones, restaurant mappings, menus, sessions, carts, order headers and lines. Session ownership and a unique idempotency pair keep orders isolated. Snapshot prices stay fixed while live menu prices can change. Start a separate prototype database by setting `CRAVZO_DB_PATH` to an unused path. The [data model study](../rea-study/DATA_MODEL.md) records the historical and current relationships.

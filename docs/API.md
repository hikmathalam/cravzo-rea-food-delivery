# Next.js API reference

The application calls these routes on its own origin. Public discovery uses the saved demo zone or the default zone. Private routes verify the shopper's Supabase session on the server. IDs are UUIDs unless marked as slugs. Amounts ending in `Paise` are integers in INR minor units.

| Method and path | Input | Successful result |
| --- | --- | --- |
| GET `/api/health` | None | 200 `{service, status, supabase}` when Auth, active catalog and pricing checks pass. Degraded results use the same shape and HTTP 503. |
| POST `/api/catalog/location` | `{zone}` with a supported delivery-zone slug | 200 `{zone}` and an HttpOnly cookie for the area |
| GET `/api/restaurants` | Saved delivery area | 200 `{zone, restaurants, source}` |
| GET `/api/restaurants/[id]/menu` | Restaurant UUID in the saved area | 200 `{restaurant, items, categories, source}` |
| GET `/api/search` or `/api/catalog/search` | Optional `q` (up to 80 characters) and `category` slug | 200 `{restaurants, dishes}` |
| POST `/api/smart-food` | `{query, useAI?}` with up to 240 query characters | 200 `{intent, mode, zone, dishes, fallbackQuery}` |
| POST `/api/cart/price` | `{items, location, coupon?}` | 200 `{items, totals, conflicts, errors, appliedCoupon, source}` for an evaluated cart |
| POST `/account/addresses` | `{label, line1, line2, zone_id, postal_code}` | 201 `{id, address}` |
| PATCH `/account/addresses` | The same address fields and `id` | 200 `{id, address}` |
| POST `/api/checkout/session` | `{cart, addressId, method, requestKey, confirmed, review}` | 201 `{id}` for a 15-minute payment session |
| POST `/api/payment/confirm` | `{paymentId, action}` | 200 `{status, orderId?}` |
| GET `/api/orders` | Signed-in shopper | 200 `{orders}`, newest first |
| GET `/api/orders/[id]` | Owned order UUID | 200 `{order}` with receipt and current timeline |
| POST `/api/orders/[id]/cancel` | Owned order UUID | 200 `{order}` if cancelled before preparation or already cancelled |
| POST `/api/orders/[id]/reorder` | Owned order UUID and current saved area | 200 `{basket}` with revalidated items |
| GET `/auth/confirm` | Supabase PKCE `code` or email `token_hash` with type `email` or `signup` | Redirect to the validated account or checkout destination, or to sign-in with confirmation feedback |

Sign-up, sign-in and logout use the UI's server actions. Private responses use `Cache-Control: private, no-store`. JSON commands require `Content-Type: application/json` and reject cross-origin browser requests. Location, Finder, cart and checkout/payment command bodies have byte limits. Requests that exceed the applicable limit receive 413.

## Caching and recovery

Public browse routes can reuse a server-side catalog snapshot with 30-second revalidation. The delivery zone is chosen per request. The HTTP listing and search responses continue to use `no-store`. Cart quotes, delivery-zone changes, Smart Food Finder and checkout or reorder validation read the current catalog. Payment and order responses retain `private, no-store`.

Order tracking uses the returned polling interval. After a transient failure, the page checks again in five seconds and offers an immediate retry. The persisted order remains authoritative. Confirmation redirects use `no-store` and `Referrer-Policy: no-referrer`.

## Cart and payment contracts

Cart items contain only `{itemId, quantity}`. Quantities are integers between 1 and 9. Duplicate lines and browser-supplied price fields fail input validation. The quote builds `unitPricePaise` and `lineTotalPaise` from the current menu. The totals consist of `subtotalPaise`, `discountPaise`, `deliveryChargePaise`, `packagingChargePaise`, `platformChargePaise`, `simulatedTaxPaise` and `grandTotalPaise`. Availability conflicts and multiple restaurants can leave totals null. An invalid coupon results in an undiscounted quote and a user-facing error.

Checkout's `cart` is the cart payload above. Set `confirmed` to true only after the shopper confirms, and send the displayed quote's `items` and `totals` in `review`. The server compares the review to its current calculation. The method is `upi`, `card` or `cod`. Send a stable `requestKey` of 8–100 ASCII letters, digits, underscores or hyphens for identical retries.

Payment actions are `approve`, `decline`, `retry`, `cancel` and `confirm_cod`. Possible status values are `pending`, `approved`, `declined`, `cancelled` and `expired`. Only approval or COD confirmation can create an order. A repeated approval after success returns the same order ID. No real UPI or card credentials are accepted.

## Checkout state and access

Checkout validates the authenticated shopper, address ownership and active delivery area. It rechecks the restaurant, menu and coupon against current database rules. The reviewed amounts detect a stale or altered bill. An altered review returns HTTP 409 with `PRICE_CHANGED`, and the caller must review the current bill before resubmitting.

The database locks the payment session during confirmation. Concurrent confirmations return the same order ID. A decline retains the cart and permits retry. Cancelling a session or reaching its 15-minute expiry prevents order creation. Confirming cash on delivery creates a receipt with `paymentStatus: "cash_due"`. The approved receipt contains the address snapshot, item snapshot, authoritative totals and server timestamps.

Order details expose the current status, recorded events and the next polling delay. Server-side progression is based on the stored placement time and per-order stage interval. A cancelled order remains terminal. A cancellation request after preparation begins returns HTTP 409 with `CANCELLATION_CLOSED`. Another shopper's receipt and payment session return HTTP 404.

## Errors and recovery

- 400 indicates a malformed or invalid input. 415 indicates an unsupported content type.
- 401 means a private route needs sign-in. 403 indicates a forbidden origin or command. 404 covers unavailable catalog entries and unknown or unowned private IDs.
- 422 indicates the address write could not be accepted. Review the selected zone and address fields.
- 409 indicates a conflicting order action or a changed review, price, address or availability. Refresh and confirm the current details before retrying checkout.
- 503 indicates the backing data or order service is unavailable. Finder can supply a `fallbackQuery` for regular search.
- Order errors return `{error, code}`, most public routes return `{error}`, and the cart-price route returns its quote shape with documented errors and conflicts.

See the [order schemas](../src/features/orders/contract.ts), [cart schemas](../src/features/cart/contract.ts), [Finder schemas](../src/features/smart-food/contract.ts) and [REA design history](../rea-study/API_DESIGN.md).

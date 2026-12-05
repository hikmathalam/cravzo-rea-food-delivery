# Cravzo API design

The browser uses same-origin JSON under `/api`. Identifiers are opaque demo strings. Money fields ending in `Paise` are integer INR minor units. Session and order responses use `Cache-Control: no-store` and a session cookie is issued on the first API request.

| Method and path | Input | Success |
| --- | --- | --- |
| GET /api/locations | — | 200 `{locations}` |
| GET /api/session | — | 200 `{location,cart}` |
| PUT /api/location | `{locationId,revision,confirmClear?}` | 200 `{location,cart}` |
| GET /api/restaurants | session zone | 200 `{restaurants}` |
| GET /api/restaurants/:id | restaurant ID | 200 `{restaurant,items}` |
| GET /api/search?q=… | 0–80 trimmed chars | 200 `{restaurants,dishes}`; empty term returns empty arrays |
| PUT /api/cart/items/:id | `{quantity,revision,replaceCart?}` | 200 `{location,cart}` |
| POST /api/checkout | `Idempotency-Key` header, `{revision,address,paymentOutcome}` | 201 `{order,state}`; matching replay returns 200 |
| GET /api/orders | current session | 200 `{orders}`, newest first |
| GET /api/orders/:id | order ID | 200 `{order}` |

`cart` includes `revision`, `restaurantId`, `restaurantName`, `items` and `subtotalPaise`, `deliveryFeePaise`, `totalPaise`. Each cart item contains `id`, `name`, `quantity`, `unitPricePaise` and `lineTotalPaise`. Orders include restaurant and address snapshots, line items, monetary totals, `createdAt` in ISO UTC, `status` and `refreshAfterMs` (null when delivered). A dish search result carries `restaurantId` to open the associated menu. Use only `approved` or `declined` for `paymentOutcome`. The duplicate key uses 8–100 URL-safe alphanumeric, hyphen or underscore characters.

All errors use `{error:{code,message},state?}`. State is the equivalent of GET /api/session when a cart refresh would help.

| Status | Codes |
| --- | --- |
| 400 | `INVALID_INPUT`, `INVALID_JSON` |
| 403 | `ORIGIN_REJECTED` for cross-origin mutations |
| 404 | `NOT_FOUND` for unknown routes or objects, orders outside the session, or a restaurant outside the selected zone |
| 405 | `METHOD_NOT_ALLOWED` |
| 409 | `STALE_CART`, `CONFIRM_LOCATION_CHANGE`, `CONFIRM_CART_REPLACEMENT`, `ITEM_UNAVAILABLE`, `EMPTY_CART`, `PRICE_CHANGED`, `IDEMPOTENCY_CONFLICT` |
| 413 / 415 | `BODY_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` |
| 422 | `PAYMENT_DECLINED` (simulation) |
| 500 | `INTERNAL_ERROR` |

The API accepts JSON objects up to 8 KiB. Changes use the authoritative state returned by the API, especially after conflicts, rather than retrying writes blindly.


## Phase 5 cart price

`POST /api/cart/price` accepts a JSON object with `items` (a list of `{itemId, quantity}`), `location` (an active delivery-zone slug), and an optional `coupon`. Item IDs are UUIDs. Quantities are integers from 1 to 9, and repeated item IDs or extra fields are rejected. The quote reads the active catalog, zone assignments and pricing rules on the server.

The response includes validated `items` with server unit and line prices, `totals`, per-item `conflicts`, validation `errors` and `appliedCoupon`. Totals include the food subtotal, discount, delivery, packaging, platform fee, simulated tax and grand total in paise. An unavailable or mixed-restaurant cart has null totals. An invalid promo yields an undiscounted quote and a coupon error. Successful quotes identify their source as Supabase or the labeled loopback preview.

The endpoint returns 200 for evaluated cart requests, 400 for invalid input or an unknown delivery area, 415 for non-JSON requests, and 503 when current pricing is unavailable. Responses are sent with `Cache-Control: no-store`.

## Phase 6 Next.js API

Public discovery uses the active delivery-area cookie. Private requests use a verified Supabase session and return 404 for orders or payment sessions owned by another shopper. Money fields ending in `Paise` are integer INR minor units.

| Method and path | Input | Result |
| --- | --- | --- |
| GET /api/restaurants | Active delivery area | `{zone, restaurants, source}` |
| GET /api/restaurants/[id]/menu | Restaurant UUID and active area | `{restaurant, items, categories, source}` |
| GET /api/search | Query parameters `q` and `category` | `{restaurants, dishes}`; `/api/catalog/search` remains available |
| POST /api/cart/price | Phase 5 cart payload | Quote, conflicts and validation errors |
| POST /account/addresses | Label, address lines, zone UUID and PIN code | `{id, address}` |
| PATCH /account/addresses | Address fields and `id` of the saved address | Updated `{id, address}` |
| POST /api/checkout/session | `{cart, addressId, method, requestKey, confirmed, review}` | `{id}` for the 15-minute payment session |
| POST /api/payment/confirm | `{paymentId, action}` | `{status, orderId?}` |
| GET /api/orders | Signed-in user | `{orders}`, newest first |
| GET /api/orders/[id] | Order UUID | `{order}` with receipt, status, timeline and refresh interval |
| POST /api/orders/[id]/cancel | Order UUID | Updated `{order}` |
| POST /api/orders/[id]/reorder | Order UUID and active area | A freshly verified `{basket}` |

Checkout accepts `upi`, `card`, or `cod`. `confirmed` must be true. `review` contains the displayed `items` and `totals` so the server can detect a stale bill. The same request key and details return the same session. Payment actions are `approve`, `decline`, `confirm_cod`, `retry`, and `cancel`. An approved session returns the same order ID on replay. A decline can be retried before the original expiry. Expired and cancelled payments require a new checkout.

Order errors are `{error, code}`. HTTP 400 covers invalid commands, 401 requires login, 403 rejects cross-site commands, 404 covers missing or unowned records, 409 covers stale prices, address conflicts, unavailable items or an elapsed cancellation window, 415 covers unsupported request bodies, and 503 covers unavailable order services. Reorder checks current availability, serviceability and prices without copying the earlier promotion.

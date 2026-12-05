# Business rules

These rules are Cravzo design decisions. The motivating findings are linked in [TRACEABILITY.md](TRACEABILITY.md).

| Rule | Behavior |
| --- | --- |
| BR-01 Serviceability | A kitchen is orderable only in zones explicitly assigned in the seed. A confirmed zone change clears the basket atomically, even if the kitchen serves both zones. Selecting the same zone preserves the cart. |
| BR-02 Basket | Every line belongs to one kitchen. A cross-kitchen add returns a conflict until the visitor confirms replacement. Quantity is a whole number from 0 to 9. Zero removes the line, and an unavailable line can still be removed. |
| BR-03 Pricing | Integer paise, INR. The server derives subtotal and applies one ₹35 delivery fee to nonempty baskets. The demo charges no tax or additional fees. A price change updates the quote and revision, and checkout asks for a second review. |
| BR-04 Place or decline | Checkout requires a nonempty, serviceable basket and a trimmed fictional address of 5–160 characters. A simulated decline leaves the cart intact. Approval stores the receipt and line snapshots and clears the basket in one transaction. |
| BR-05 Duplicate submissions | Mutations carry the last known cart revision. Checkout also carries a key. A committed request replay returns the same order. Reusing its key with a different normalized body returns a conflict. Failed checkouts do not reserve keys. |
| BR-06 Timeline | From order creation, default 15-second stages advance as Placed, Preparing, Out for delivery and Delivered. The server computes status from the saved creation timestamp. The terminal stage stops polling. |
| BR-07 Ownership | A random browser cookie identifies a demo session. Cart and orders are private to it. A different session receives a standard 404 for order details. Clearing the cookie starts an unrelated session. |


## Phase 5 Next.js cart

The rules above describe the Phase 1 prototype. These rules apply to the Next.js cart.

| Rule | Phase 5 behavior |
| --- | --- |
| BR-01 Serviceability | The active area determines which restaurants are orderable. Confirmed area changes clear the current cart. If a saved cart survives a separate area change, the quote rechecks its items and shows any conflicts. |
| BR-02 Basket | Each cart has one kitchen. Switching kitchens requires confirmation. A line accepts a whole quantity from 1 to 9. Remove and Clear actions discard lines, including dishes that are no longer available. |
| BR-03 Pricing | Only the server calculates a quote. It uses current menu prices and active pricing rules in integer paise. A missing, unavailable, closed or unserviceable item prevents a total. The browser can refresh the quote at any time. |

The Cravzo simulation charges ₹30 for delivery below a ₹499 food subtotal. Packaging is ₹10 per nonempty cart and the platform fee is ₹5. FIRST50 is a demo promotion for any cart with at least ₹299 of food. It discounts ₹50. Eligibility for both promotion and free delivery uses the food subtotal before discount. The simulated tax is 5% of discounted food and rounds to the nearest paise with ties rounded up. An empty cart has zero fees, tax and discount.

The pricing values come from the Cravzo project specification. Checkout, payments and orders are outside Phase 5.

## Phase 6 Next.js checkout and orders

| Rule | Phase 6 behavior |
| --- | --- |
| BR-04 Checkout and payment | A signed-in shopper confirms a current bill, a saved address for the selected area, and a demo method. The session expires after 15 minutes. Demo UPI and card can succeed, fail, or be retried. Cash on delivery requires its own confirmation. Failed, cancelled and expired sessions preserve the cart. |
| BR-05 Idempotency | A request key identifies one reviewed checkout. Approval locks the session, rechecks the address, menu and fees, then creates the receipt and first event atomically. Replays return the original order. The matching browser cart clears only after confirmation. |
| BR-06 Tracking and cancellation | Order Placed, Confirmed, Preparing Food, Picked Up, Out for Delivery and Delivered advance from the saved placement time. Each new order saves the server-configured stage duration, which defaults to 30 seconds. Cancellation is available before Preparing Food and ends the simulated timeline. |
| BR-07 Ownership and reorder | Reads and commands use verified Supabase identity and ownership. Reorder refreshes item availability, serviceability and prices before preparing a cart. |

UPI, card, cash collection and delivery are simulations in Cravzo. Cash-on-delivery receipts record cash due.

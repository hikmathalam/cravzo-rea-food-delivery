# Data model

| Entity | Relationship and role |
| --- | --- |
| Location | Delivery zone. One location is active on each browser session. |
| Restaurant | Fictional kitchen with cuisine, ETA, rating and style metadata. |
| Restaurant location | Many-to-many mapping between restaurants and zones. |
| Menu item | Belongs to one restaurant. Includes category, description, integer price and availability. |
| Session | Random ID, active location and monotonic cart revision. |
| Cart item | Unique per session and menu item. Stores quantity and current quoted unit price. A cart is the set of lines for one session. |
| Order | Belongs to one session. Stores location/address/restaurant snapshots, amounts, creation time, idempotency key and request fingerprint. |
| Order item | Belongs to one order. Stores immutable item name, quantity and price snapshots. |

A declined simulation creates no order. The timeline is derived from the stored creation time, so it needs no worker or event table. See [database design](../docs/DATABASE.md) for constraints and indexes.

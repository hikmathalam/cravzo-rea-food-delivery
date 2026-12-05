# Requirements

**User:** a visitor ordering a fictional meal for a demo address.

| ID | MVP requirement and acceptance |
| --- | --- |
| R-01 | Select a demo delivery zone. Restaurants follow the selected zone, and the choice survives reload. A populated cart can be cleared only after confirmation. |
| R-02 | Browse fictional kitchen cards and open a categorized menu with prices and item availability. A restaurant outside the active zone cannot be ordered from. |
| R-03 | Find matching restaurants and dishes with case-insensitive local search. A dish result opens its restaurant menu. Missing matches get an empty state. |
| R-04 | Add, update and remove items. A cart has one kitchen, a visible bill and server-validated quantities. Switching kitchens requires confirmation. |
| R-05 | Review the bill, give a fictional address and simulate approval or decline. Approval creates exactly one receipt for repeated identical submissions. Decline preserves the current cart. |
| R-06 | View current simulated delivery progress and past orders from the same browser session. Keep order prices and item names stable after catalog changes. |
| R-07 | Run the original front end and API locally, using seeded SQLite and no external credentials or paid AI. Use keyboard-operable controls, readable mobile layouts and clear asynchronous feedback. |
| R-08 | Protect session data, handle invalid or stale requests, and provide setup, test and evidence documentation. |

The MVP excludes production accounts, real geolocation, payments and logistics, promotions, menu personalization, administration, ratings submission and real customer data.

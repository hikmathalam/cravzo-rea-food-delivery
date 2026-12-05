# Feature analysis

| Feature | Research input | Cravzo MVP |
| --- | --- | --- |
| Delivery location | O-S1, O-T2, O-T5 | Three selectable demo zones, with Jubilee Hills as the starting zone. The selection persists in the current browser session. |
| Discovery and menu | O-S2, O-T3 | Zone-scoped fictional kitchen cards and categorized menus. Unavailable items remain visible with disabled add controls. |
| Dish and restaurant search | O-S3, O-T5 | Local case-insensitive text matching across kitchen name/cuisine and available dish name. |
| Basket and pricing | O-S4, O-T2, O-T3 | One kitchen at a time, adjustable lines and server-priced totals. Changing zone or kitchen requires confirmation when items would be cleared. |
| Checkout | O-S4, O-T3 | One fictional address field, simulated approval or decline, explicit order submission and a receipt. |
| Tracking and history | O-S5, O-T3 | Server-derived timeline and persistent history scoped to the current browser session. |
| Reproducibility | O-T1, O-T4, O-T5 | Local runtime, seeded database, test command and setup walkthrough. |

The table describes the original Phase 1 scope. The submitted Next.js application adds four Mangaluru zones, Supabase accounts and saved addresses, the FIRST50 promotion, simulated payment sessions, early cancellation, reorder and Smart Food Finder. The application keeps the single-restaurant cart rule. See the [submission architecture](../docs/ARCHITECTURE.md), [API reference](../docs/API.md) and phase-specific [traceability](TRACEABILITY.md). Menu customization, multi-restaurant carts, restaurant administration and real payment or delivery connections remain outside the submission scope.

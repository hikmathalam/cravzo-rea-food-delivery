# User flows

## Public reference

Public page text shows location and search entry, city discovery, and an empty checkout with sign-in, address and payment stages. First-party Swiggy material describes the remainder from cart review to tracking. The study did not execute the full workflow. See [observations](OBSERVATIONS.md).

## Cravzo journeys

| Journey | Steps | Recovery |
| --- | --- | --- |
| Browse nearby | Start in the Jubilee Hills demo zone → choose another zone if desired → browse available kitchens → open a menu. | A stale menu link offers a return to discovery. |
| Find a craving | Submit a restaurant or dish name → view distinct restaurant and dish results → select a result to open its menu. | Empty search shows discovery. A query with no matches includes a way to clear it. |
| Build a basket | Add a dish → adjust quantities → review subtotal, delivery fee and total. | If adding from a second restaurant, ask before replacing the basket. If the delivery zone changes with items present, ask before clearing it. |
| Place an order | Open checkout → enter a fictional street or building → review amounts → choose a simulated outcome → confirm. | A decline preserves the cart and fields. A changed price requires reviewing the new total and submitting again. |
| Follow delivery | Read order receipt and progress → revisit Orders → open a previous order. | If polling fails, retain the latest successful view and offer retry. A different browser session cannot retrieve the order. |

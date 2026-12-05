# Evidence log

Checked 4 December 2026 (India time). Sources were read through the session's web tool. REA MCP was missing from the active tool registry and browser interaction was unavailable. This log contains source references and text observations. No screenshots or network traces were captured. The study made no authenticated requests and placed no orders.

| ID | Source | Method and coverage |
| --- | --- | --- |
| T1 | [Tezly repository and README](https://github.com/nxtwaveacademy/tezlt-rea-blinkit) | Read the public GitHub landing page, tree and rendered README. It identifies the independent quick-commerce project, stack, demo data and commands. |
| T2 | [Tezly architecture](https://github.com/nxtwaveacademy/tezlt-rea-blinkit/blob/main/docs/ARCHITECTURE.md) | Read the public file body, including browser/API/database boundaries, route examples and the Blinkit-to-Tezly pattern table. |
| T3 | [Tezly database guide](https://github.com/nxtwaveacademy/tezlt-rea-blinkit/blob/main/docs/DATABASE.md) | Read the schema and permissions overview, migration order and seed workflow. |
| T4 | [Tezly setup guide](https://github.com/nxtwaveacademy/tezlt-rea-blinkit/blob/main/docs/SETUP.md) | Read the environment and setup sections, trial order flow and test categories. |
| T5 | [Tezly package manifest](https://github.com/nxtwaveacademy/tezlt-rea-blinkit/blob/main/package.json) | Read the raw public file. It declares `vitest run` and separate build, type checking and lint scripts. Direct Vitest-config fetch and shell Git access failed. |
| T6 | [Tezly pricing module](https://raw.githubusercontent.com/nxtwaveacademy/tezlt-rea-blinkit/main/src/lib/pricing.ts) | Public source confirms cart pricing uses catalog prices, quantity caps and configurable fees. Direct access to the cart route file was unavailable. |
| S1 | [Swiggy homepage](https://www.swiggy.com/) | Public page text shows a delivery-location input and search entry. |
| S2 | [Swiggy Hyderabad food delivery](https://www.swiggy.com/city/hyderabad/order-online) | Public city food-delivery page lists restaurants and discovery links. The homepage city footer link resolved to Dineout during the check, so the dedicated food-delivery page was used instead. |
| S3 | [Swiggy restaurant menu](https://www.swiggy.com/city/hyderabad/telugu-medium-jubilee-hills-rest741975?query=Mutton+Biryani&source=collection&subSource=seo_dish_city) | Public restaurant page text showed a delivery-area notice, menu headings, dish descriptions, prices and add controls. Cart action was untested. |
| S4 | [Swiggy search](https://www.swiggy.com/search) | Public page text shows the search field for food and restaurants. No query was submitted. |
| S5 | [Swiggy checkout](https://www.swiggy.com/checkout) | Public anonymous visit showed an empty cart, sign-in/sign-up prompt and address/payment headings. |
| S6 | [Swiggy's ordering guide](https://blog.swiggy.com/food/a-beginners-guide-to-ordering-food-online/) | First-party guide describes browsing, cart, payment and tracking. Platform details are illustrative and may differ across clients or time. |
| S7 | [Swiggy business overview](https://www.swiggy.com/corporate/our-business/) | First-party description corroborates discovery, menus, payment and tracking as high-level capabilities. |
| S8 | [Swiggy Incognito Mode announcement](https://www.swiggy.com/corporate/press-release/why-delete-when-you-can-go-incognito-swiggy-launches-incognito-mode-for-private-ordering-on-food-and-swiggy-instamart/) | First-party announcement references the normal order-history experience. No history screen was accessed. |

For later authorized observations, record the public URL, access time and method, location or signed-in state if relevant, what appeared, and what remains unknown. Store attachments only when they were actually captured and checked for private data. Use separate labels for Cravzo screenshots and test artifacts.

## Submission review — 5 December 2026

The earlier log records a text-only web review. The submission workspace also contains existing Swiggy UI captures. Their original capture time and tool were unrecorded. The images below are useful as visible UI evidence within those limits. No network request, payment result or authenticated behavior is inferred from them.

| ID | Existing capture | Directly visible |
| --- | --- | --- |
| S9 | [Homepage navigation and search](image%20copy%202.png) | Delivery-location and search controls, with separate entry points for Food Delivery, Instamart and Dineout. Compare S1. |
| S10 | [Homepage food categories](image%20copy.png) | Food categories and a separate Dineout restaurant section. |
| S11 | [Mangaluru restaurant listing](image%20copy%204.png) | The Mangaluru heading, restaurant cards with ratings, ETA, cuisine and locality, and a sorting control. Compare the general listing in S2. |
| S12 | [Homepage footer](image.png) | A list of cities with food delivery and site navigation. |

Four other workspace captures show account, cart or address information and are excluded by Git ignore rules. Their originals stay local. Use the public checkout evidence S5 and first-party guidance S6 for checkout observations. Signed-in checkout completion, payment responses and tracking internals remain unobserved.

The final review re-opened the public Swiggy homepage and Tezly repository with the web tool on 5 December 2026. The homepage still displayed location and search entry points. Cravzo product screenshots, when linked from the project README, show the independent local demo.

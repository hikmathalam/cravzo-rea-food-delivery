# Cravzo demo guide

Allow 3–5 minutes for the walkthrough. Start the application and prepare a demo session before presenting. The disposable fixture advances every three seconds. With the existing hosted database, use `ORDER_SIM_SECONDS=3` in your local demo process if you want to show all six stages within the walkthrough. It applies to new orders. With the 30-second default, have a completed demo receipt ready to show alongside the new order. [Loopback fixture setup](SETUP.md#full-loopback-demo-with-disposable-data), [hosted database setup](DATABASE.md)

## Before presenting

- Verify `/api/health` returns connected. Start in a fresh browser profile with an empty cart, and choose Mangaluru Central. Check that Spice Junction and Urban Slice are visible.
- For a hosted demonstration, prepare an authorized, confirmed demo account before the talk. Use fictional names and addresses for checkout. The fixture signs in a new `example.com` account immediately when its address starts with something other than `verify-`.
- Leave the optional model disabled. Payments and delivery use the built-in simulation.

| Time | Show | Expected result |
| --- | --- | --- |
| 0:00–0:40 | On Home, show the active area, food categories and nearby restaurants. Open the restaurant listing and flip the pure vegetarian filter, then clear it. | Discovery reflects the selected zone and filters. |
| 0:40–1:10 | Open Search, choose **Try Smart Food Finder**, and submit **Vegetarian pizza under ₹400**. | Rule-based results show eligible catalog dishes. |
| 1:10–1:55 | Open Spice Junction from Home. Add two Garden Biryani portions, open the drawer, then choose **View full cart**. Apply `FIRST50` from **Demo promo code**. | The bill shows a ₹458 subtotal, ₹50 discount and ₹473.40 grand total with the standard seeded rules. |
| 1:55–2:45 | Choose **Go to checkout**, sign in if prompted, and add **Home**, **42 Demo Avenue**, PIN **575001**, in the active area. Select **Demo card** and confirm the review. | Checkout shows the saved address and validated bill. |
| 2:45–3:30 | Click **Simulate failed payment**, then **Retry payment** and **Simulate successful payment**. | The failed attempt retains the cart. Successful confirmation opens one receipt and clears the confirmed cart. |
| 3:30–4:15 | Show the six-stage simulated timeline, follow it to Delivered, then open **Order history** and reopen the receipt. | The receipt and total persist. The timeline updates from server state. |
| 4:15–4:45 | If time permits, choose **Reorder** and show the new cart quote. Finish on the REA evidence and traceability pages in the repository. | The current catalog is revalidated and the student can show which tests cover the journey. |

Use the fixture for a full demo when hosted Auth or email is pending. Close by showing one research observation, the matching requirement and test, and how the Next.js server and PostgreSQL guarantee one order per payment session. For a future public demonstration, complete the release smoke checks on the assigned HTTPS origin first. [Evidence](../rea-study/evidence/README.md), [traceability](../rea-study/TRACEABILITY.md), [deployment verification](DEPLOYMENT.md#5-verify-the-live-release)

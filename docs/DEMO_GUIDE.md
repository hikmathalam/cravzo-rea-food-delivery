# Cravzo demo guide

Allow 3–5 minutes for the walkthrough. Prepare the data service and open the application before presenting. Use the [loopback fixture](SETUP.md#full-loopback-demo-with-disposable-data) for a reproducible session, or use a [migrated and seeded Supabase project](DATABASE.md). The fixture advances every three seconds. For a configured project, set `ORDER_SIM_SECONDS=3` before starting the app if the full timeline needs to fit the presentation. This setting affects new orders.

## Before presenting

- Verify `/api/health` returns connected. Start in a fresh browser profile with an empty cart, and choose Mangaluru Central. Check that Spice Junction and Urban Slice are visible.
- Create a fictional demo account before the talk if hosted email confirmation is enabled. Use fictional names and addresses. With the fixture, any fresh `example.com` address that does not begin with `verify-` signs in immediately when registered.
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

If the hosted readiness check is blocked, present the disposable fixture and identify it as local verification. A loopback preview without the fixture can show discovery and the cart. Use the fixture or a ready Supabase project for authentication and checkout.

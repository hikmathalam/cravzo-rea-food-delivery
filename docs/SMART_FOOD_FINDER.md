# Cravzo Smart Food Finder

Open **Try Smart Food Finder** from the regular Search page, or visit `/search/smart`. Describe a dish, cuisine, diet or budget in one query. For example, try “vegetarian Italian pizza under ₹400” or “South Indian dosa up to Rs. 160”.

The default rule-based parser extracts a food category, cuisine, a maximum per-item INR budget, vegetarian or non-vegetarian preference, and food keywords. It supports digit-based rupee amounts with optional commas and paise. The maximum is inclusive. Cards come from active, available items at open restaurants serving the selected area. **Add** uses the usual Cravzo cart and its one-restaurant rule.

If the live catalog is unavailable or there are no matches, the finder links to regular search. The Smart Food Finder uses database results, while the existing regular search can still show its labeled local preview. Follow the [database setup guide](DATABASE.md) to migrate and seed a Cravzo catalog.

## Optional AI query parsing

Set `CRAVZO_SMART_OPENAI_API_KEY` in the server environment to offer the **Use AI to interpret this query** checkbox. Leave the key blank for rule-based search alone. `CRAVZO_SMART_OPENAI_MODEL` defaults to `gpt-4.1-mini` and accepts a Responses API model that supports Structured Outputs. Use the server environment for both values. [OpenAI Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)

An opted-in request sends the query text and cuisine and category vocabulary to OpenAI. The server validates the structured response with Zod and retains explicit rule-based constraints. The provider interprets filters. Cravzo retrieves the results, checks the active area and availability, and displays actual catalog prices. The provider receives no payment or order tools. Adding a dish is a separate user action.

The result identifies **Rule-based search** or **AI-assisted query parsing**. Missing credentials, provider errors, timeouts, refusals and invalid model output fall back to rules.

## API and verification

`POST /api/smart-food` accepts `{query, useAI?}`. Queries are 1–240 characters after trimming. The response includes the interpreted filters, mode, active zone, matching dish and restaurant records, and a regular-search fallback term. It returns HTTP 503 when database-backed results are unavailable.

Run `npm test` for parser, matching, provider validation and fallback checks. Playwright exercises the finder, cart, and fallback against the local Supabase fixture. Provider tests substitute a simulated structured response.

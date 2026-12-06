import { cartInput, cartInputErrors, emptyQuote, type CartPriceResponse } from "@/features/cart/contract";
import { loadPricingRules } from "@/features/cart/data";
import { priceCart } from "@/features/cart/price-cart";
import { loadCatalog } from "@/features/discovery/data";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";

const headers = { "Cache-Control": "no-store" };
const unavailable = () => Response.json(
  emptyQuote([{ code: "PRICING_UNAVAILABLE", message: "Current prices are unavailable. Try refreshing your cart." }]),
  { status: 503, headers },
);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json(emptyQuote([{ code: "ORIGIN_REJECTED", message: "Use the Cravzo site." }]),
    { status: 403, headers });
  let body: unknown;
  try { body = await readJsonBody(request, 64 * 1024); }
  catch (error) {
    if (error instanceof JsonBodyError) return Response.json(emptyQuote([{ code: error.code, message: error.message }]),
      { status: error.status, headers });
    return unavailable();
  }
  const input = cartInput.safeParse(body);
  if (!input.success) return Response.json(emptyQuote(cartInputErrors(input.error)), { status: 400, headers });

  try {
    const { catalog, source } = await loadCatalog("fresh");
    if (source === "error") return unavailable();
    const rules = await loadPricingRules(source);
    const quote: CartPriceResponse = { ...priceCart(input.data, catalog, rules), source };
    const status = quote.errors.some(({ code }) => code === "UNKNOWN_LOCATION") ? 400 : 200;
    return Response.json(quote, { status, headers });
  } catch {
    return unavailable();
  }
}

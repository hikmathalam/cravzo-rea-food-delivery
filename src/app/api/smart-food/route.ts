import { getDiscovery } from "@/features/discovery/data";
import { smartInput, type SmartResult } from "@/features/smart-food/contract";
import { foodVocabulary, matchFood, normalSearchTerm } from "@/features/smart-food/match";
import { mergeFoodIntent, parseFoodQuery } from "@/features/smart-food/parser";
import { interpretWithAI } from "@/features/smart-food/provider";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: "Search from the Cravzo site." }, { status: 403, headers });
  }
  let body: unknown;
  try { body = await readJsonBody(request, 4096); }
  catch (error) {
    if (error instanceof JsonBodyError) return Response.json({ error: error.message }, { status: error.status, headers });
    return Response.json({ error: "Smart Food Finder is unavailable. Try regular search." }, { status: 503, headers });
  }
  const input = smartInput.safeParse(body);
  if (!input.success) {
    return Response.json({ error: "Enter a food query of up to 240 characters." }, { status: 400, headers });
  }

  const { query, useAI } = input.data;
  const { catalog, source, zone } = await getDiscovery("fresh");
  if (source !== "supabase" || !catalog || !zone) {
    const vocabulary = { categories: [], cuisines: [] };
    const intent = parseFoodQuery(query, vocabulary);
    return Response.json({
      error: "The live food catalog is unavailable. Try regular search.",
      fallbackQuery: normalSearchTerm(query, intent, vocabulary),
    }, { status: 503, headers });
  }

  const vocabulary = foodVocabulary(catalog);
  const rules = parseFoodQuery(query, vocabulary);
  const model = useAI ? await interpretWithAI(query, vocabulary) : null;
  const intent = model ? mergeFoodIntent(rules, model, vocabulary) : rules;
  const result: SmartResult = {
    intent, mode: model ? "ai" : "rules", zone: zone.slug,
    dishes: matchFood(catalog, zone, intent), fallbackQuery: normalSearchTerm(query, rules, vocabulary),
  };
  return Response.json(result, { headers });
}

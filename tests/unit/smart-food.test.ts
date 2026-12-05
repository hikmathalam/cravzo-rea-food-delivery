import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";
import { catalogSchema } from "@/features/discovery/catalog";
import { getDiscovery } from "@/features/discovery/data";
import { foodVocabulary, matchFood } from "@/features/smart-food/match";
import { parseFoodQuery } from "@/features/smart-food/parser";
import { POST } from "@/app/api/smart-food/route";

vi.mock("@/features/discovery/data", () => ({ getDiscovery: vi.fn() }));

const catalog = catalogSchema.parse(buildDemoCatalog());
const vocabulary = foodVocabulary(catalog);
const central = catalog.zones.find(({ slug }) => slug === "mangaluru-central")!;
const surathkal = catalog.zones.find(({ slug }) => slug === "surathkal")!;
const configuredKey = "sk-cravzo-fixture-example";
const simpleIntent = {
  foodPreference: null, cuisine: null, maxBudgetPaise: null, vegetarian: null, keywords: [],
};

function request(query: string, useAI = false) {
  return POST(new Request("http://localhost/api/smart-food", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, useAI }),
  }));
}

function mockAI(intent: unknown) {
  const fetch = vi.fn(async () => Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(intent) }] }],
  }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Smart Food Finder rules", () => {
  it("extracts food preference, cuisine, vegetarian preference, explicit budget and keywords", () => {
    expect(parseFoodQuery("Find vegetarian Italian mushroom pizza under ₹400.", vocabulary)).toEqual({
      foodPreference: "pizza", cuisine: "Italian", maxBudgetPaise: 40000, vegetarian: true, keywords: ["mushroom"],
    });
    expect(parseFoodQuery("Non-veg chicken under Rs. 1,250.50", vocabulary)).toMatchObject({
      vegetarian: false, maxBudgetPaise: 125050, keywords: ["chicken"],
    });
    expect(parseFoodQuery("Could you find a South Indian dosa on a budget of INR 200?", vocabulary)).toEqual({
      foodPreference: "south-indian", cuisine: "South Indian", maxBudgetPaise: 20000, vegetarian: null, keywords: ["dosa"],
    });
    expect(parseFoodQuery("Something sweet for 0 rupees", vocabulary)).toMatchObject({ foodPreference: "desserts", maxBudgetPaise: 0 });
  });

  it("checks zone, actual item price, kitchen openings and diet flags", () => {
    const query = parseFoodQuery("vegetarian pizza under ₹349", vocabulary);
    const results = matchFood(catalog, central, query);
    expect(results.map(({ item }) => item.slug)).toEqual(["basil-margherita", "chili-corn-pizza"]);
    expect(results.map(({ item }) => item.price_paise)).toEqual([32900, 34900]);
    expect(matchFood(catalog, surathkal, query)).toEqual([]);
    expect(matchFood(catalog, central, parseFoodQuery("chicken pizza under ₹500", vocabulary))).toEqual([]);
    expect(matchFood(catalog, central, parseFoodQuery("fish curry under 500", vocabulary))).toEqual([]);
  });

  it("skips dishes with unknown diet when a strict vegetarian preference is requested", () => {
    const unknown = { ...catalog, menu_items: catalog.menu_items.map((item) =>
      item.slug === "basil-margherita" ? { ...item, is_vegetarian: null } : item) };
    expect(matchFood(unknown, central, parseFoodQuery("veg pizza ₹335", vocabulary))).toEqual([]);
    expect(matchFood(catalog, central, parseFoodQuery("show me something", vocabulary))).toEqual([]);
  });
});

describe("Smart Food Finder API", () => {
  it("uses rules with no key and does not contact the model", async () => {
    vi.mocked(getDiscovery).mockResolvedValue({ source: "supabase", catalog, zone: central });
    vi.stubEnv("CRAVZO_SMART_OPENAI_API_KEY", "");
    const fetch = mockAI(simpleIntent);
    const result = await request("veg pizza under 350", true);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ mode: "rules", dishes: [
      { item: { slug: "basil-margherita", price_paise: 32900 } },
      { item: { slug: "chili-corn-pizza", price_paise: 34900 } },
    ] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses optional AI interpretation and preserves explicit local filters", async () => {
    vi.mocked(getDiscovery).mockResolvedValue({ source: "supabase", catalog, zone: central });
    vi.stubEnv("CRAVZO_SMART_OPENAI_API_KEY", configuredKey);
    const fetch = mockAI({ ...simpleIntent, cuisine: "Italian", vegetarian: false, maxBudgetPaise: 90000, keywords: ["mushroom"] });
    const result = await request("veg pizza under ₹400", true);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      mode: "ai", intent: { vegetarian: true, maxBudgetPaise: 40000 },
      dishes: [{ item: { slug: "roasted-mushroom-pizza", price_paise: 37900 } }],
    });
    expect(fetch).toHaveBeenCalledOnce();
    const options = (fetch.mock.calls as unknown[][])[0][1] as RequestInit;
    const body = JSON.parse(options.body as string);
    expect(body).toMatchObject({ store: false, text: { format: { type: "json_schema" } } });
    expect(body.tools).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("roasted-mushroom-pizza");
  });

  it("falls back to the rules for fabricated fields, a refusal or provider errors", async () => {
    vi.mocked(getDiscovery).mockResolvedValue({ source: "supabase", catalog, zone: central });
    vi.stubEnv("CRAVZO_SMART_OPENAI_API_KEY", configuredKey);
    mockAI({ ...simpleIntent, restaurants: [{ name: "Model Pizza", price: 1 }] });
    expect(await (await request("veg pizza under 350", true)).json()).toMatchObject({ mode: "rules" });

    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      status: "completed", output: [{ type: "message", content: [{ type: "refusal" }] }],
    })));
    expect(await (await request("veg pizza under 350", true)).json()).toMatchObject({ mode: "rules" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response("unauthorized", { status: 401 })));
    expect(await (await request("veg pizza under 350", true)).json()).toMatchObject({ mode: "rules" });
  });

  it("rejects preview data and skips the provider when the database is unavailable", async () => {
    vi.mocked(getDiscovery).mockResolvedValue({ source: "preview", catalog, zone: central });
    vi.stubEnv("CRAVZO_SMART_OPENAI_API_KEY", configuredKey);
    const fetch = mockAI(simpleIntent);
    const result = await request("chicken pizza under ₹300", true);
    expect(result.status).toBe(503);
    expect(await result.json()).toMatchObject({ fallbackQuery: "chicken pizza" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects out-of-contract inputs before reading the database", async () => {
    expect((await request("x".repeat(241))).status).toBe(400);
    expect((await request("  ")).status).toBe(400);
    expect(getDiscovery).not.toHaveBeenCalled();
  });
});

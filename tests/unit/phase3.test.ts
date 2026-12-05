import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { demoPricingRows } from "../../scripts/demo-pricing.mjs";
import { addressInput, authReturnPath, confirmationInput, signupInput } from "@/features/auth/validation";
import { readAppOrigin } from "@/lib/auth-origin";

const configured = {
  NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo_example",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Phase 3 health", () => {
  it("reports unconfigured without attempting a request", async () => {
    for (const name of Object.keys(configured)) vi.stubEnv(name, "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ service: "cravzo", status: "degraded", supabase: "unconfigured" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [200, 200, undefined, "connected", 200],
    [200, 404, "PGRST205", "schema_missing", 503],
    [404, 404, undefined, "unreachable", 503],
    [401, 401, undefined, "rejected", 503],
  ] as const)("reports Auth %i and catalog %i as %s", async (auth, catalog, code, result, status) => {
    for (const [name, value] of Object.entries(configured)) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", vi.fn(async (url: URL) => {
      return url.pathname.startsWith("/auth")
        ? Response.json({ external: { email: true } }, { status: auth })
        : Response.json(catalog === 200 ? (url.pathname.endsWith("/pricing_rules") ? demoPricingRows : [{ id: "fixture" }])
          : { code }, { status: catalog });
    }));
    const response = await GET();
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ supabase: result });
  });
  it.each(["restaurants", "menu_items", "pricing_rules"])("detects missing seed data in %s", async (missing) => {
    for (const [name, value] of Object.entries(configured)) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", vi.fn(async (url: URL) => {
      const table = url.pathname.split("/").at(-1);
      if (url.pathname.startsWith("/auth")) return Response.json({ external: { email: true } });
      if (table === missing) return Response.json([]);
      return Response.json(table === "pricing_rules" ? demoPricingRows : [{ id: "fixture" }]);
    }));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ supabase: "data_missing" });
  });
  it("reports a missing Phase 5 pricing column even when the catalog is reachable", async () => {
    for (const [name, value] of Object.entries(configured)) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", vi.fn(async (url: URL) => {
      if (url.pathname.startsWith("/auth")) return Response.json({ external: { email: true } });
      if (url.pathname.endsWith("/pricing_rules")) return Response.json({ code: "42703" }, { status: 400 });
      return Response.json([]);
    }));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ supabase: "schema_missing" });
  });
});

describe("Phase 3 inputs", () => {
  it("keeps confirmation redirects on supported pages", () => {
    expect(authReturnPath("/checkout")).toBe("/checkout");
    expect(authReturnPath("//example.com")).toBe("/account");
    expect(authReturnPath("/account?redirect=https://example.com")).toBe("/account");
    expect(confirmationInput.safeParse({ code: "test-code", next: "/checkout" }).success).toBe(true);
    expect(confirmationInput.safeParse({ token_hash: "test-hash", type: "email", next: "/checkout" }).success).toBe(true);
    expect(confirmationInput.safeParse({ token_hash: "test-hash", type: "recovery" }).success).toBe(false);
    expect(readAppOrigin("https://user@example.com")).toBeNull();
  });

  it("validates signup byte limits and address ownership inputs", () => {
    expect(signupInput.safeParse({ name: "  Demo  ", email: "demo@example.com", password: "a long password" }).success).toBe(true);
    expect(signupInput.safeParse({ name: "Demo", email: "demo@example.com", password: "🍔".repeat(20) }).success).toBe(false);
    expect(addressInput.safeParse({ label: "Home", line1: "Mock Lane 42", line2: "", zone_id: "not-a-uuid", postal_code: "575001" }).success).toBe(false);
  });
});

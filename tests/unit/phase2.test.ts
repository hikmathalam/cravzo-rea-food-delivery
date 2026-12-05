import { describe, expect, it } from "vitest";
import { parseSearchQuery } from "@/features/discovery/search-query";
import { readSupabaseConfig } from "@/lib/supabase/config";
import { referenceId, restaurantSlug } from "@/lib/route-params";

const project = {
  NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo_example",
};


describe("Phase 2 Supabase configuration", () => {
  it("runs without settings and recognizes the example values", () => {
    expect(readSupabaseConfig({})).toEqual({ status: "unconfigured" });
    expect(readSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "your-publishable-key",
    })).toEqual({ status: "unconfigured" });
  });

  it("accepts an HTTPS project origin and a local Supabase origin", () => {
    expect(readSupabaseConfig(project)).toMatchObject({ status: "configured", url: project.NEXT_PUBLIC_SUPABASE_URL });
    expect(readSupabaseConfig({ ...project, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }).status).toBe("configured");
  });

  it("identifies malformed and partial settings without echoing the values", () => {
    expect(readSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_example",
    })).toEqual({
      status: "invalid",
      fields: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
    });
    expect(readSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: "http://demo.supabase.co" }).status).toBe("invalid");
    expect(readSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: project.NEXT_PUBLIC_SUPABASE_URL })).toEqual({
      status: "invalid", fields: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
    });
  });
});

describe("Phase 2 route boundaries", () => {
  it("normalizes a search query and rejects a query over 80 characters", () => {
    expect(parseSearchQuery("  paneer  ")).toMatchObject({ success: true, data: "paneer" });
    expect(parseSearchQuery(["pizza", "rice"])).toMatchObject({ success: true, data: "pizza" });
    expect(parseSearchQuery(undefined)).toMatchObject({ success: true, data: "" });
    expect(parseSearchQuery("x".repeat(81))).toMatchObject({ success: false });
  });

  it("checks slugs and reference IDs", () => {
    expect(restaurantSlug.safeParse("saffron-steam").success).toBe(true);
    expect(restaurantSlug.safeParse("a/b").success).toBe(false);
    expect(referenceId.safeParse("demo_123").success).toBe(true);
    expect(referenceId.safeParse("demo 123").success).toBe(false);
  });

});

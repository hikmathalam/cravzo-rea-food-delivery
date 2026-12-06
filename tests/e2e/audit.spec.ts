import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

test("home and cart expose usable labels, keyboard focus, and a responsive hero", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  await page.goto("/");
  const hero = page.getByRole("img", { name: /saffron biryani/i });
  await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const src = await hero.evaluate((image: HTMLImageElement) => image.currentSrc);
  expect(new URL(src).pathname).toBe("/_next/image");
  expect(new URL(src).searchParams.get("url")).toBe("/food/cravzo-hero.webp");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

  const cart = page.getByRole("button", { name: "Cart, 0 items", exact: true });
  await cart.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Close cart" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(cart).toBeFocused();
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const checker = (window as typeof window & {
      axe: { run: (options: object) => Promise<{ violations: { id: string }[] }> };
    }).axe;
    const result = await checker.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return result.violations.map(({ id }) => id);
  });
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("API boundaries reject unsupported requests without changing the selected area", async ({ page, request }) => {
  await page.goto("/");
  const area = page.locator(".location-trigger");
  await expect(area).toContainText("Mangaluru Central");

  const crossOrigin = await page.request.post("/api/catalog/location", {
    data: { zone: "surathkal" },
    headers: { origin: "http://sibling.example.test", "sec-fetch-site": "same-site" },
  });
  expect(crossOrigin.status()).toBe(403);
  await page.reload();
  await expect(area).toContainText("Mangaluru Central");

  const oversized = await request.post("/api/smart-food", { data: { query: "x".repeat(5000) } });
  expect(oversized.status()).toBe(413);
  const invalid = await request.post("/api/cart/price", { data: {
    location: "mangaluru-central", items: [{ itemId: "95762934-c829-4b24-a207-20930709fc57", quantity: 1.5 }],
  } });
  expect(invalid.status()).toBe(400);
});

test("isolates delivery areas and validates sold-out items on fresh quotes", async ({ request }) => {
  const central = await request.get("/api/restaurants");
  const centralListing = await central.json();
  expect(centralListing.zone.slug).toBe("mangaluru-central");
  expect(central.headers()["cache-control"]).toContain("no-store");
  expect(centralListing.restaurants.map(({ rating }: { rating: number }) => rating))
    .toEqual(centralListing.restaurants.map(({ rating }: { rating: number }) => rating).sort((a: number, b: number) => b - a));

  const other = await request.get("/api/restaurants", { headers: { cookie: "cravzo-delivery-zone=surathkal" } });
  const otherListing = await other.json();
  expect(otherListing.zone.slug).toBe("surathkal");
  expect(otherListing.restaurants.map(({ id }: { id: string }) => id))
    .not.toEqual(centralListing.restaurants.map(({ id }: { id: string }) => id));
  const unsupported = await request.post("/api/catalog/location", { data: { zone: "unsupported-demo-zone" } });
  expect(unsupported.status()).toBe(404);
  expect(unsupported.headers()["set-cookie"]).toBeUndefined();
  expect((await request.get("/api/restaurants/11111111-1111-4111-8111-111111111111/menu")).status()).toBe(404);

  const kitchen = centralListing.restaurants.find(({ slug }: { slug: string }) => slug === "urban-slice");
  const menu = await (await request.get("/api/restaurants/" + kitchen.id + "/menu")).json();
  const soldOut = menu.items.find(({ slug }: { slug: string }) => slug === "smoked-chicken-pizza");
  const price = await request.post("/api/cart/price", {
    data: { location: "mangaluru-central", items: [{ itemId: soldOut.id, quantity: 1 }] },
  });
  expect(await price.json()).toMatchObject({ totals: null, conflicts: [{ itemId: soldOut.id, code: "SOLD_OUT" }] });
});

test("sets production browser protections and keeps confirmation redirects private", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["x-powered-by"]).toBeUndefined();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  const callback = await request.get("/auth/confirm?token_hash=invalid&type=email", { maxRedirects: 0 });
  expect(callback.status()).toBe(307);
  expect(callback.headers()["referrer-policy"]).toBe("no-referrer");
  expect(callback.headers()["cache-control"]).toContain("no-store");
  expect(new URL(callback.headers().location).pathname).toBe("/login");
});

test("keeps regular search input disabled until its client script can hydrate", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/chunks\/app\/search\/page-[^/]+\.js$/, async (route) => {
    await held;
    await route.continue();
  });

  try {
    await page.goto("/search", { waitUntil: "commit" });
    await expect(page.getByRole("searchbox", { name: "Dish or restaurant" })).toBeDisabled();
  } finally {
    release();
  }
  const field = page.getByRole("searchbox", { name: "Dish or restaurant" });
  await field.fill("Garden Biryani");
  await expect(page.getByRole("heading", { name: "Garden Biryani", exact: true })).toBeVisible();
});

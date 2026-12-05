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

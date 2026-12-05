import { expect, test } from "@playwright/test";

const routeShells = [
  ["/restaurants", "Restaurants"],
  ["/restaurants/spice-junction", "Spice Junction"],
  ["/search", "Search"],
  ["/cart", "Your cart"],
  ["/login", "Sign in"],

] as const;

test("every deep link has an accessible route shell", async ({ page }) => {
  for (const [path, heading] of routeShells) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("heading", { name: heading, level: 1, exact: true })).toBeVisible();
  }
});

test("navigation, location disclosure, and search work across viewports", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Good Food\.\s*Great Mood\./ })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  for (const label of ["Restaurants", "Search", "Log in"]) {
    await expect(nav.getByRole("link", { name: label })).toBeVisible();
  }
  await expect(nav.getByRole("button", { name: "Cart, 0 items" })).toBeVisible();
  const width = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(width.content).toBeLessThanOrEqual(width.viewport);
  await expect(page.getByRole("contentinfo")).toBeVisible();

  if (test.info().project.name === "desktop-chromium") {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  }

  const location = page.locator(".location-trigger");
  await location.click();
  await expect(page.getByText("Choose a supported demo area.")).toBeVisible();
  await location.press("Escape");
  await expect(page.getByText("Choose a supported demo area.")).toBeHidden();

  await page.getByRole("searchbox", { name: "Dish or restaurant" }).fill("biryani");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL("/search?q=biryani");
  await expect(page.getByRole("heading", { name: "Search for “biryani”", level: 2 })).toBeVisible();

  await nav.getByRole("button", { name: "Cart, 0 items" }).click();
  await page.getByRole("dialog", { name: "Your cart" }).getByRole("link", { name: "View full cart" }).click();
  await expect(nav.getByRole("link", { name: "Cart" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL("/login");
});

test("unknown pages have a recovery link and the API reports health", async ({ page, request }) => {
  const response = await page.goto("/nonexistent");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Back to Cravzo" }).click();
  await expect(page).toHaveURL("/");

  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  expect(health.headers()["cache-control"]).toBe("no-store");
  expect(await health.json()).toMatchObject({ service: "cravzo", status: "ok" });
});

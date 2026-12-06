import { expect, test } from "@playwright/test";

test("selects a persistent delivery area and opens a category from the home page", async ({ page }) => {
  await page.goto("/");
  const area = page.locator(".location-trigger");
  const nearby = page.getByRole("region", { name: "All nearby restaurants" });
  await expect(area).toContainText("Mangaluru Central");
  await expect(nearby.getByRole("heading", { name: "Urban Slice" })).toBeVisible();
  await expect(nearby.getByRole("heading", { name: "Burger District" })).toHaveCount(0);
  await expect(page.getByText("Local demo catalog", { exact: false })).toHaveCount(0);
  await area.click();
  await page.getByRole("button", { name: "Surathkal" }).click();
  await expect(area).toContainText("Surathkal");
  await expect(nearby.getByRole("heading", { name: "Burger District" })).toBeVisible();
  await expect(nearby.getByRole("heading", { name: "Urban Slice" })).toHaveCount(0);
  await page.reload();
  await expect(area).toContainText("Surathkal");
  await area.click();
  await page.getByRole("button", { name: "Mangaluru Central" }).click();
  await expect(area).toContainText("Mangaluru Central");
  await page.getByRole("region", { name: "What are you craving?" }).getByRole("link", { name: "Pizza" }).click();
  await expect(page).toHaveURL("/restaurants?category=pizza");
  await expect(page.getByRole("region", { name: "Restaurant results" }).getByRole("heading", { name: "Urban Slice" })).toBeVisible();
});

test("combines all six restaurant filters", async ({ page }) => {
  await page.goto("/restaurants");
  const results = page.getByRole("region", { name: "Restaurant results" });
  await expect(results.getByRole("heading", { name: "Coastal Kitchen" })).toBeVisible();
  await page.getByRole("button", { name: "Rating 4.0+", exact: true }).click();
  await expect(results.getByRole("heading", { name: "Coastal Kitchen" })).toHaveCount(0);
  await page.getByRole("button", { name: "Pure vegetarian", exact: true }).click();
  await expect(results.getByRole("heading", { name: "Sweet Theory" })).toBeVisible();
  await page.getByRole("button", { name: "Offers", exact: true }).click();
  await expect(results.getByRole("heading", { name: "Sweet Theory" })).toHaveCount(0);
  await page.getByLabel("Delivery time", { exact: true }).selectOption("25");
  await expect(page).toHaveURL(/time=25/);
  await page.getByLabel("Cuisine", { exact: true }).selectOption("South Indian");
  await expect(page).toHaveURL(/cuisine=South\+Indian/);
  await page.getByLabel("Price for two", { exact: true }).selectOption("under400");
  await expect(page).toHaveURL(/price=under400/);
  await expect(results.getByRole("heading", { name: "1 restaurant", exact: true })).toBeVisible();
  await expect(results.getByRole("heading", { name: "Dosa Street" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(results.getByRole("heading", { name: "Coastal Kitchen" })).toBeVisible();
});

test("searches a menu and keeps the local cart count in sync", async ({ page }) => {
  await page.goto("/restaurants/spice-junction");
  const field = page.getByRole("searchbox", { name: "Search within menu" });
  await field.fill("garden");
  await expect(page.getByRole("heading", { name: "Garden Biryani" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saffron Chicken Biryani" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add Garden Biryani to cart" }).click();
  await expect(page.getByRole("button", { name: "Cart, 1 item", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Cart, 1 item", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cart, 1 item", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer.getByRole("heading", { name: "Garden Biryani" })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Increase quantity of Garden Biryani" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Checkout" })).toHaveCount(0);
});

test("debounces search and handles suggestions, categories, empty results and API errors", async ({ page }) => {
  let requests = 0;
  let failPizza = true;
  await page.route("**/api/catalog/search?*", async (route) => {
    requests++;
    const query = new URL(route.request().url()).searchParams.get("q");
    if (query === "pizza" && failPizza) {
      failPizza = false;
      return route.fulfill({ status: 503, json: { error: "Fixture unavailable" } });
    }
    await route.continue();
  });
  await page.goto("/search");
  const field = page.getByRole("searchbox", { name: "Dish or restaurant" });
  await field.fill("bir");
  await field.fill("biryani");
  await expect(page.getByRole("status")).toContainText("Searching");
  await expect(page.getByRole("navigation", { name: "Search suggestions" }).getByRole("link", { name: "Spice Junction" }))
    .toBeVisible();
  expect(requests).toBe(1);
  await page.getByRole("group", { name: "Filter search by category" }).getByRole("button", { name: "Biryani", exact: true }).click();
  await expect(page).toHaveURL(/category=biryani/);
  await expect(page.getByRole("heading", { name: "Garden Biryani" })).toBeVisible();
  await field.fill("no such dish");
  await expect(page.getByRole("heading", { name: "No matches found" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await field.fill("pizza");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Search is unavailable");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Urban Slice" })).toBeVisible();
});

test("keeps primary pages within the requested viewport widths", async ({ page }) => {
  test.setTimeout(90000);
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/restaurants", "/restaurants/spice-junction", "/search"]) {
      await page.goto(route);
      const metrics = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
      expect(metrics.content, `${route} at ${width}px`).toBeLessThanOrEqual(metrics.viewport);
      if (route === "/" && width === 1920) {
        const phrase = page.locator(".hero h1 span");
        await expect.poll(() => phrase.evaluate((element) => element.getClientRects().length)).toBe(1);
      }
    }
  }
});

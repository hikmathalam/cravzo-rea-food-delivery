import { expect, test } from "@playwright/test";

test("finds zone-scoped catalog dishes with rules and adds one to the cart", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("link", { name: "Try Smart Food Finder" }).click();
  await expect(page).toHaveURL("/search/smart");
  await expect(page.getByRole("heading", { name: "Cravzo Smart Food Finder" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Describe what you want to eat" }).fill("Vegetarian pizza under ₹400.");
  await page.getByRole("button", { name: "Find dishes" }).click();

  const results = page.getByRole("region", { name: "Matching dishes" });
  await expect(results.getByText("Rule-based search")).toBeVisible();
  await expect(results.getByText("Up to ₹400")).toBeVisible();
  await expect(results.getByRole("heading", { name: "Basil Margherita" })).toBeVisible();
  await expect(results.getByRole("heading", { name: "Smoked Chicken Pizza" })).toHaveCount(0);
  await expect(results.getByRole("heading", { name: "Double Smash Burger" })).toHaveCount(0);
  const dish = results.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Chili Corn Pizza" }) });
  await expect(dish.getByText("₹349", { exact: true })).toBeVisible();
  await dish.getByRole("button", { name: "Add Chili Corn Pizza to cart" }).click();
  await page.getByRole("button", { name: "Cart, 1 item", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer.getByRole("heading", { name: "Chili Corn Pizza" })).toBeVisible();
  await expect(drawer.getByText("₹349", { exact: true }).first()).toBeVisible();
});

test("offers regular search when no eligible dish is found or the finder is unavailable", async ({ page }) => {
  await page.goto("/search/smart");
  const input = page.getByRole("searchbox", { name: "Describe what you want to eat" });
  await input.fill("Chicken pizza under ₹500");
  await page.getByRole("button", { name: "Find dishes" }).click();
  await expect(page.getByRole("heading", { name: "No dishes match your preferences" })).toBeVisible();
  await page.getByRole("link", { name: "Try regular search" }).click();
  await expect(page).toHaveURL("/search?q=chicken");
  await expect(page.getByRole("heading", { name: /Search for.*chicken/ })).toBeVisible();

  await page.route("**/api/smart-food", (route) => route.fulfill({
    status: 503, json: { error: "The live food catalog is unavailable. Try regular search.", fallbackQuery: "pizza" },
  }));
  await page.getByRole("link", { name: "Try Smart Food Finder" }).click();
  await expect(page).toHaveURL("/search/smart");
  await input.fill("Pizza");
  await page.getByRole("button", { name: "Find dishes" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("live food catalog is unavailable");
  await page.getByRole("link", { name: "Try regular search" }).click();
  await expect(page).toHaveURL("/search?q=pizza");
  await expect(page.getByRole("heading", { name: /Search for.*pizza/ })).toBeVisible();
});

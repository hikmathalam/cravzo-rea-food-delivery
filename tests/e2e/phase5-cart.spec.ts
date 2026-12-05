import { expect, test } from "@playwright/test";

const garden = "Garden Biryani";
const saffron = "Saffron Chicken Biryani";

test("edits quantities in the drawer and full cart, applies a coupon, and restores after reload", async ({ page }) => {
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: `Add ${garden} to cart` }).click();
  const cart = page.getByRole("button", { name: /Cart, \d+ items?$/ });
  await cart.click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("₹285.45", { exact: true })).toBeVisible();
  await drawer.getByRole("button", { name: `Increase quantity of ${garden}` }).click();
  await expect(drawer.getByRole("status").filter({ hasText: "2 items" })).toBeVisible();
  await drawer.getByLabel("Demo promo code").fill("first50");
  await drawer.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(drawer.getByText("FIRST50 applied")).toBeVisible();
  await expect(drawer.getByText("₹473.40", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(cart).toBeFocused();
  await cart.click();
  await drawer.getByRole("link", { name: "View full cart" }).click();
  await expect(page).toHaveURL("/cart");
  await page.reload();
  await expect(page.getByText("₹473.40", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: `Decrease quantity of ${garden}` }).click();
  await expect(page.getByRole("alert").filter({ hasText: "FIRST50 requires" })).toBeVisible();
  await expect(page.getByRole("button", { name: `Decrease quantity of ${garden}` })).toBeDisabled();
  await page.getByRole("button", { name: `Remove ${garden}`, exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});

test("confirms restaurant replacement and a location change before clearing the cart", async ({ page }) => {
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: `Add ${garden} to cart` }).click();
  await page.goto("/restaurants/urban-slice");
  const another = page.getByRole("button", { name: "Add Roasted Mushroom Pizza to cart" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await another.click();
  await expect(page.getByRole("status").filter({ hasText: "Your cart was kept." })).toBeAttached();
  page.once("dialog", (dialog) => dialog.accept());
  await another.click();
  await page.getByRole("button", { name: "Cart, 1 item" }).click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await expect(cart.getByRole("heading", { name: "Roasted Mushroom Pizza" })).toBeVisible();
  await expect(cart.getByRole("heading", { name: garden })).toHaveCount(0);
  await cart.getByRole("button", { name: "Close cart" }).click();
  const selector = page.locator(".location-trigger");
  await selector.click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Surathkal" }).click();
  await expect(selector).toContainText("Mangaluru Central");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Surathkal" }).click();
  await expect(selector).toContainText("Surathkal");
  await expect(page.getByRole("button", { name: "Cart, 0 items" })).toBeVisible();
});

test("revalidates a saved cart after the area changes elsewhere", async ({ page }) => {
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: `Add ${saffron} to cart` }).click();
  await page.goto("/cart");
  await expect(page.getByText("Grand total", { exact: true })).toBeVisible();
  const change = await page.request.post("/api/catalog/location", { data: { zone: "surathkal" } });
  expect(change.ok()).toBe(true);
  await page.reload();
  await expect(page.getByText("This restaurant does not serve the selected area.")).toBeVisible();
  await expect(page.getByText("Grand total", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Increase quantity of ${saffron}` })).toBeDisabled();
  await page.getByRole("button", { name: "Clear cart" }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});

test("quotes authoritative values for a restored Phase 4 cart and rejects client prices on the API", async ({ page }) => {
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: `Add ${garden} to cart` }).click();
  const itemId = await page.evaluate(() => {
    const key = "cravzo-discovery-basket-v1";
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.items[0].unitPaise = 1;
    localStorage.setItem(key, JSON.stringify(stored));
    return stored.items[0].id;
  });
  await page.goto("/cart");
  await expect(page.getByText("₹285.45", { exact: true })).toBeVisible();
  const invalid = await page.request.post("/api/cart/price", { data: {
    items: [{ itemId, quantity: 1, unitPricePaise: 1 }], location: "mangaluru-central",
  } });
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({ totals: null, errors: [{ code: "INVALID_INPUT" }] });
});

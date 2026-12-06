import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = "Cravzo demo test pass 31!";
const fixture = "http://127.0.0.1:3101";

async function login(page: Page) {
  const email = `customer-${randomUUID()}@example.com`;
  const created = await page.request.post(fixture + "/auth/v1/signup", {
    data: { email, password, data: { display_name: "Cravzo Order Tester" } },
  });
  expect(created.ok()).toBe(true);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function address(page: Page, street = "42 Demo Avenue") {
  await page.getByRole("button", { name: "Add delivery address" }).click();
  await page.getByLabel("Label", { exact: true }).fill("Home");
  await page.getByLabel("Street address").fill(street);
  await page.getByLabel("PIN code").fill("575001");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByRole("radio", { name: /Home/ })).toBeChecked();
}

async function submitReview(page: Page) {
  const next = page.getByRole("button", { name: "Continue to demo payment" });
  await expect(next).toBeDisabled();
  await page.getByRole("checkbox", { name: /I confirm the delivery address, bill/ }).check();
  await next.click();
  await expect(page).toHaveURL(/\/payment\/[0-9a-f-]+$/);
}

test("checks out from home through login, address edit, mock retry, delivery and history", async ({ page }) => {
  test.setTimeout(60_000);

  await page.goto("/");
  await page.getByRole("region", { name: "All nearby restaurants" }).getByRole("link", { name: /Spice Junction/ }).click();
  const add = page.getByRole("button", { name: "Add Garden Biryani to cart" });
  await add.click();
  await page.getByRole("button", { name: "Cart, 1 item", exact: true }).click();
  await page.getByRole("dialog").getByRole("link", { name: "View full cart" }).click();
  await page.getByRole("link", { name: "Go to checkout" }).click();
  await expect(page).toHaveURL("/login?next=%2Fcheckout");
  await login(page);
  await expect(page).toHaveURL("/checkout");
  await expect(page.getByRole("heading", { name: "Spice Junction" })).toBeVisible();
  await address(page);
  await page.getByRole("button", { name: "Edit Home" }).click();
  await page.getByLabel("Street address").fill("44 Edited Demo Avenue");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("44 Edited Demo Avenue", { exact: false })).toBeVisible();
  await expect(page.getByText("₹285.45", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Demo card" }).check();
  await submitReview(page);
  const paymentId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByRole("heading", { name: "Demo card" })).toBeVisible();
  await page.getByRole("button", { name: "Simulate failed payment" }).click();
  await expect(page.getByText("Demo payment failed. Your cart is saved.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cart, 1 item", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retry payment" }).click();
  await page.getByRole("button", { name: "Simulate successful payment" }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  await expect(page.getByRole("button", { name: "Cart, 0 items", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Delivery timeline" })).toBeVisible();
  await expect(page.getByText("44 Edited Demo Avenue", { exact: false })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Delivered" })).toBeVisible({ timeout: 27000 });
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);

  const orderPath = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Order history", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your orders" })).toBeVisible();
  await expect(page.getByRole("link", { name: /View order/ })).toHaveCount(1);
  await expect(page.getByText("Delivered", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /View order/ }).click();
  await expect(page).toHaveURL(orderPath);
  await expect(page.getByRole("status").filter({ hasText: "Delivered" })).toBeVisible();

  const responses = await Promise.all([1, 2].map(() => page.request.post("/api/payment/confirm", {
    data: { paymentId, action: "approve" },
  })));
  for (const response of responses) {
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({ status: "approved", orderId: orderPath.split("/").at(-1) });
  }
  await page.goto("/restaurants/spice-junction");
  await add.click();
  await expect(page.getByRole("button", { name: "Cart, 1 item", exact: true })).toBeVisible();
  await page.goto("/payment/" + paymentId);
  await expect(page).toHaveURL(orderPath);
  await expect(page.getByRole("button", { name: "Cart, 1 item", exact: true })).toBeVisible();
});

test("confirms cash on delivery, cancels early, and builds a freshly validated reorder", async ({ page }) => {
  await page.goto("/login?next=%2Fcheckout");
  await login(page);
  await expect(page).toHaveURL("/checkout");
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: "Add Garden Biryani to cart" }).click();
  await page.goto("/checkout");
  await address(page, "28 Fictional Road");
  await page.getByRole("radio", { name: "Demo cash on delivery" }).check();
  await submitReview(page);
  await page.getByRole("button", { name: "Confirm cash on delivery" }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  const path = new URL(page.url()).pathname;
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cancelled" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "Cancelled" })).toBeVisible();
  await page.getByRole("button", { name: "Reorder" }).click();
  await expect(page).toHaveURL("/cart");
  await expect(page.getByRole("heading", { name: "Garden Biryani" })).toBeVisible();
  await expect(page.getByText("₹285.45", { exact: true })).toBeVisible();

  await page.goto(path);
  let releaseResponse!: () => void;
  let responseReady!: () => void;
  const pendingResponse = new Promise<void>((resolve) => { releaseResponse = resolve; });
  const reorderStarted = new Promise<void>((resolve) => { responseReady = resolve; });
  await page.route("**/reorder", async (route) => {
    const response = await route.fetch();
    responseReady();
    await pendingResponse;
    await route.fulfill({ response });
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reorder" }).click();
  await reorderStarted;
  const second = await page.context().newPage();
  try {
    await second.goto("/restaurants/spice-junction");
    await second.getByRole("button", { name: "Add Garden Biryani to cart" }).click();
  } finally {
    releaseResponse();
    await second.close();
  }
  await expect(page.getByRole("alert").filter({ hasText: "Your cart changed while checking the menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cart, 2 items", exact: true })).toBeVisible();
  await page.unroute("**/reorder");
  await page.goto("/cart");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/login?next=%2Forders");
  await login(page);
  await expect(page).toHaveURL("/orders");
  await expect(page.getByRole("heading", { name: "No orders yet" })).toBeVisible();
  const inaccessible = await page.request.get("/api" + path);
  expect(inaccessible.status()).toBe(404);
  expect((await page.request.post("/api" + path + "/cancel")).status()).toBe(404);
  expect((await page.request.post("/api" + path + "/reorder")).status()).toBe(404);
});

test("exposes public discovery and requires login for private APIs", async ({ request }) => {
  const restaurants = await request.get("/api/restaurants");
  expect(restaurants.ok()).toBe(true);
  const catalog = await restaurants.json();
  const restaurant = catalog.restaurants.find((entry: { slug: string }) => entry.slug === "spice-junction");
  const menu = await request.get("/api/restaurants/" + restaurant.id + "/menu");
  expect(menu.ok()).toBe(true);
  expect(await menu.json()).toMatchObject({ restaurant: { name: "Spice Junction" } });
  expect((await request.get("/api/search?q=biryani")).ok()).toBe(true);
  const id = randomUUID();
  expect((await request.get("/api/orders")).status()).toBe(401);
  expect((await request.get("/api/orders/" + id)).status()).toBe(401);
  expect((await request.post("/api/orders/" + id + "/cancel")).status()).toBe(401);
  expect((await request.post("/api/orders/" + id + "/reorder")).status()).toBe(401);
  expect((await request.post("/api/checkout/session", { data: {} })).status()).toBe(401);
  expect((await request.post("/api/payment/confirm", { data: { paymentId: id, action: "approve" } })).status()).toBe(401);
});

test("resumes tracking automatically after a transient network failure", async ({ page }) => {
  test.setTimeout(55_000);
  await page.goto("/login?next=%2Fcheckout");
  await login(page);
  await expect(page).toHaveURL("/checkout");
  await page.goto("/restaurants/spice-junction");
  await page.getByRole("button", { name: "Add Garden Biryani to cart" }).click();
  await page.goto("/checkout");
  await address(page);
  await page.getByRole("radio", { name: "Demo cash on delivery" }).check();
  await submitReview(page);

  let orderReads = 0;
  await page.route(/\/api\/orders\/[0-9a-f-]{36}$/, async (route) => {
    if (++orderReads === 1) await route.abort("connectionreset");
    else await route.continue();
  });
  await page.getByRole("button", { name: "Confirm cash on delivery" }).click();
  const trackingError = page.getByRole("main").getByRole("alert").filter({ hasText: "Tracking is temporarily unavailable" });
  await expect(trackingError).toBeVisible({ timeout: 10000 });
  await expect.poll(() => orderReads, { timeout: 12000 }).toBeGreaterThan(1);
  await expect(page.getByRole("status").filter({ hasText: "Delivered" })).toBeVisible({ timeout: 22000 });
  await expect(trackingError).toHaveCount(0);
});

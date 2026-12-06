import { createHash, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("confirms an account, protects checkout, and preserves a saved address and login", async ({ page }) => {
  const email = `verify-${randomUUID()}@example.com`;
  const password = "Cravzo test password 31!";
  await page.goto("/checkout");
  await expect(page).toHaveURL("/login?next=%2Fcheckout");
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("Cravzo Test Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email for a confirmation link", { exact: false })).toBeVisible();

  const token = createHash("sha256").update(email).digest("hex");
  await page.goto(`/auth/confirm?type=email&token_hash=${token}&next=%2Fcheckout`);
  await expect(page).toHaveURL("/checkout");
  await expect(page.getByRole("heading", { name: "Checkout", level: 1 })).toBeVisible();
  const sessionCookies = (await page.context().cookies()).filter(({ name }) => name.startsWith("sb-"));
  expect(sessionCookies.length).toBeGreaterThan(0);
  expect(sessionCookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === "Lax")).toBe(true);
  await page.getByRole("link", { name: "Manage delivery addresses" }).click();
  await expect(page.getByRole("heading", { name: "Cravzo Test Customer" })).toBeVisible();

  await page.getByLabel("Label").fill("Demo home");
  await page.getByLabel("Street address").fill("42 Mock Address Lane");
  await page.getByLabel("Delivery zone", { exact: true }).selectOption({ label: "Bejai" });
  await page.getByLabel("PIN code").fill("575001");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Delivery address saved.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("42 Mock Address Lane", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/account");
  await expect(page).toHaveURL("/login?next=%2Faccount");

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("incorrect password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password combination did not work.")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByText("42 Mock Address Lane", { exact: false })).toBeVisible();
});

test("handles immediate signup, invalid confirmations and untrusted return paths", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=invalid&type=email&next=https%3A%2F%2Fexample.com");
  await expect(page).toHaveURL("/login?error=confirmation&next=%2Faccount");
  await expect(page.getByText("This confirmation link could not be verified.", { exact: false })).toBeVisible();

  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("Immediate Signup");
  await page.getByLabel("Email").fill(`signup-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("Cravzo test password 55!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("heading", { name: "Immediate Signup" })).toBeVisible();
});


test("loads the local fallback if a kitchen image fails", async ({ page }) => {
  await page.route("**/food/dosa.webp", (route) => route.abort());
  await page.goto("/restaurants");
  const card = page.getByRole("link", { name: /Dosa Street/ });
  const image = card.locator("img");
  await expect(image).toHaveAttribute("src", "/food/fallback.webp");
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
});

test("leaves the original account intact after repeated signup and rejects revoked cookies", async ({ page }) => {
  const email = "duplicate-" + randomUUID() + "@example.com";
  const password = "Cravzo original password 39!";
  await page.goto("/signup");
  await page.getByLabel("Name").fill("Original Shopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/account");
  const cookies = (await page.context().cookies()).filter(({ name }) => name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");

  await page.context().addCookies(cookies);
  const revoked = await page.request.get("/api/orders");
  expect(revoked.status()).toBe(401);
  await page.goto("/checkout");
  await expect(page).toHaveURL("/login?next=%2Fcheckout");

  await page.goto("/signup");
  await page.getByLabel("Name").fill("Replacement Shopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Cravzo second password 69!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/Check your email for a confirmation link/)).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Original Shopper" })).toBeVisible();
});

import { expect, type Page } from "@playwright/test";

export const adminEmail = "morocco-admin@example.test";
const password = "synthetic-morocco-passphrase";

export async function submitCredentials(page: Page, email: string, mode: "sign-in" | "register") {
  if (mode === "register") {
    await page.getByRole("button", { name: "Create an account", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  }
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form").getByRole("button", {
    name: mode === "register" ? "Create Account" : "Sign In",
    exact: true,
  }).click();
}

export async function registerProvider(page: Page, email: string) {
  await page.goto("/en/connexion");
  await submitCredentials(page, email, "register");
  await expect(page).toHaveURL(/\/en\/espace\/compte$/);
}

export async function signInAdmin(page: Page) {
  await page.goto("/en/connexion");
  await submitCredentials(page, adminEmail, "sign-in");
  await expect(page).toHaveURL(/\/en\/espace\/admin$/);
}

export async function createListing(page: Page, kind: "company" | "professional", name: string, slug: string) {
  await page.goto(`/en/espace/onboarding?type=${kind}`);
  await page.getByLabel("Public name").fill(name);
  await page.getByLabel("Public URL").fill(slug);
  await page.getByRole("button", { name: "Create draft" }).click();
  const route = kind === "company" ? "entreprise" : "professionnel";
  const path = `/en/espace/${route}/${slug}`;
  await expect(page).toHaveURL(new RegExp(`${path}(?:\\?|$)`));
  return path;
}

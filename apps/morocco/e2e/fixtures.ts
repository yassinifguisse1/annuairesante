import { expect, type Page } from "@playwright/test";

import { readLatestEmail, readLatestEmailCode } from "./local-convex";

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

/** Enters the latest emailed code on the "Confirm your email" step. */
export async function confirmEmailCode(page: Page, email: string) {
  await expect(page.getByRole("heading", { name: "Confirm your email" })).toBeVisible();
  await expect.poll(() => readLatestEmail(email)?.subject ?? "").toContain("Confirm");
  await page.getByLabel("Confirmation code", { exact: true }).fill(readLatestEmailCode(email));
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
}

export async function registerProvider(page: Page, email: string) {
  await page.goto("/en/connexion");
  await submitCredentials(page, email, "register");
  await confirmEmailCode(page, email);
  await expect(page).toHaveURL(/\/en\/espace\/compte$/);
}

/** Signs in with an emailed code (the "email-code" provider). */
export async function signInWithEmailCode(page: Page, email: string, locale = "en") {
  await page.goto(`/${locale}/connexion?mode=email`);
  // Type only once the email-code form itself is on screen.
  await expect(page.getByRole("button", { name: "Send email code", exact: true })).toBeVisible();
  await page.getByLabel("Email address", { exact: true }).fill(email);
  const before = readLatestEmail(email)?.text;
  await page.getByRole("button", { name: "Send email code", exact: true }).click();
  await expect.poll(() => readLatestEmail(email)?.text !== before).toBe(true);
  await page.getByLabel("Sign-in code", { exact: true }).fill(readLatestEmailCode(email));
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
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

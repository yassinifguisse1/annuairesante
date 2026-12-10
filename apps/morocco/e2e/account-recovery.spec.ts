import { expect, test } from "@playwright/test";

import { createListing, registerProvider, signInWithEmailCode } from "./fixtures";
import { assertAnonymousLoopbackConvex, readLatestEmail, readLatestEmailCode } from "./local-convex";

const email = "recovery-owner@example.test";
const listingName = "Recovery browser test practice";
const slug = "e2e-account-recovery";
const newPassword = "a-brand-new-synthetic-passphrase";

test("one account per verified email: email-code sign-in and password reset reach the same listing", async ({ browser, page }) => {
  test.setTimeout(150_000);
  assertAnonymousLoopbackConvex();

  await test.step("Sign-up confirms the email, then the provider creates a listing", async () => {
    await registerProvider(page, email);
    await createListing(page, "professional", listingName, slug);
  });

  await test.step("An email-code sign-in opens the same account, not an empty one", async () => {
    const context = await browser.newContext();
    try {
      const codePage = await context.newPage();
      await signInWithEmailCode(codePage, email);
      await expect(codePage).toHaveURL(/\/en\/espace(?:\/|$)/);
      await codePage.goto(`/en/espace/professionnel/${slug}`);
      await expect(codePage.getByText(listingName).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  await test.step("A forgotten password is reset with an emailed code", async () => {
    const context = await browser.newContext();
    try {
      const resetPage = await context.newPage();
      await resetPage.goto("/en/connexion");
      await resetPage.getByRole("button", { name: "Forgot your password?" }).click();
      await expect(resetPage.getByRole("heading", { name: "Reset your password" })).toBeVisible();
      await resetPage.getByLabel("Email address", { exact: true }).fill(email);
      const before = readLatestEmail(email)?.text;
      await resetPage.getByRole("button", { name: "Send reset code" }).click();
      await expect.poll(() => readLatestEmail(email)?.text !== before).toBe(true);
      expect(readLatestEmail(email)?.subject).toContain("Password reset");
      await resetPage.getByLabel("Reset code", { exact: true }).fill(readLatestEmailCode(email));
      await resetPage.getByLabel("New password", { exact: true }).fill(newPassword);
      await resetPage.getByRole("button", { name: "Change password" }).click();
      await expect(resetPage).toHaveURL(/\/en\/espace(?:\/|$)/);
      await resetPage.goto(`/en/espace/professionnel/${slug}`);
      await expect(resetPage.getByText(listingName).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  await test.step("The new password signs in to the same account", async () => {
    const context = await browser.newContext();
    try {
      const signInPage = await context.newPage();
      await signInPage.goto("/en/connexion");
      await signInPage.getByLabel("Email address", { exact: true }).fill(email);
      await signInPage.getByLabel("Password", { exact: true }).fill(newPassword);
      await signInPage.locator("form").getByRole("button", { name: "Sign In", exact: true }).click();
      await expect(signInPage).toHaveURL(/\/en\/espace(?:\/|$)/);
      await signInPage.goto(`/en/espace/professionnel/${slug}`);
      await expect(signInPage.getByText(listingName).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

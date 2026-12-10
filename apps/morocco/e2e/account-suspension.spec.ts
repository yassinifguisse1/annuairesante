import { expect, test } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";

const accounts = en.adminAccounts;

test("administrator suspends a provider account, the provider is blocked, then access returns on reinstatement", async ({ browser, page }) => {
  const providerContext = await browser.newContext();
  try {
    const provider = await providerContext.newPage();
    await registerProvider(provider, "suspension-provider@example.test");
    const reference = await provider.getByText(en.adminTeam.accountReference, { exact: true }).locator("..").locator("code").textContent();
    if (!reference) throw new Error("The provider’s account reference is missing.");
    const name = "suspension-provider";
    const companyName = "Suspension Clinic";
    const companyPath = await createListing(provider, "company", companyName, "suspension-clinic");

    await signInAdmin(page);
    await page.goto("/en/espace/admin");
    await page.getByRole("link", { name: en.workspace.admin.sections.users, exact: true }).first().click();
    await expect(page).toHaveURL(/\/en\/espace\/admin\/utilisateurs/);
    await page.getByLabel(accounts.find.label).fill(reference);
    await page.getByRole("button", { name: accounts.find.submit }).click();
    const detail = page.getByTestId("admin-account-detail");
    await expect(detail.getByRole("heading", { name, level: 2 })).toBeVisible();
    await expect(detail.getByTestId("account-status")).toHaveText(accounts.status.active);
    await expect(detail.getByRole("link", { name: companyName })).toBeVisible();

    await detail.getByRole("button", { name: accounts.actions.suspend }).click();
    const suspend = page.getByRole("dialog", { name: accounts.titles.suspend });
    await suspend.getByRole("button", { name: accounts.actions.suspend }).click();
    await expect(suspend.getByText(accounts.reasonError)).toBeVisible();
    await suspend.getByLabel(accounts.reason).fill("Repeated spam enquiries");
    await suspend.getByRole("button", { name: accounts.actions.suspend }).click();
    await expect(page.getByText(accounts.done.suspend.replace("{name}", name))).toBeVisible();
    await expect(detail.getByTestId("account-status")).toHaveText(accounts.status.suspended);
    await expect(page.getByTestId("admin-account-history").getByText("Reason: Repeated spam enquiries")).toBeVisible();
    await expect(page.getByRole("table", { name: accounts.suspendedList.title }).getByText(name, { exact: true })).toBeVisible();

    // The suspended provider loses access to every signed-in page, including an open session.
    for (const path of ["/en/espace", companyPath, "/en/connexion"]) {
      await provider.goto(path);
      await expect(provider.getByRole("heading", { name: en.accountSuspended.title })).toBeVisible();
    }
    await provider.goto("/ar/espace");
    await expect(provider.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(provider.getByRole("heading", { name: ar.accountSuspended.title })).toBeVisible();
    // The public listing pages are not affected by the account suspension.
    expect((await page.request.get("/en/entreprises")).status()).toBe(200);

    await detail.getByRole("button", { name: accounts.actions.reinstate }).click();
    const reinstate = page.getByRole("dialog", { name: accounts.titles.reinstate });
    await reinstate.getByRole("button", { name: accounts.actions.reinstate }).click();
    await expect(page.getByText(accounts.done.reinstate.replace("{name}", name))).toBeVisible();
    await expect(detail.getByTestId("account-status")).toHaveText(accounts.status.active);
    await expect(page.getByText(accounts.suspendedList.empty)).toBeVisible();

    await provider.goto(companyPath);
    await expect(provider.getByRole("heading", { name: en.accountSuspended.title })).toHaveCount(0);
    await expect(provider.getByText(companyName).first()).toBeVisible();

    await page.goto(`/ar/espace/admin/utilisateurs?account=${reference}`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: ar.adminAccounts.title, level: 1 })).toBeVisible();
    await expect(page.getByTestId("admin-account-history").getByRole("listitem")).toHaveCount(2);
  } finally {
    await providerContext.close();
  }
});

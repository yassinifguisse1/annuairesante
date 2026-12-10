import { expect, test } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { registerProvider, signInAdmin } from "./fixtures";

const manage = en.adminListingManagement;

test("administrator creates, edits, publishes, suspends a listing and manages its members", async ({ browser, page }) => {
  const providerContext = await browser.newContext();
  try {
    const provider = await providerContext.newPage();
    await registerProvider(provider, "admin-listing-owner@example.test");
    const reference = await provider.getByText(en.adminTeam.accountReference, { exact: true }).locator("..").locator("code").textContent();
    if (!reference) throw new Error("The provider’s account reference is missing.");

    const name = "Dr Admin Listing";
    const slug = "admin-created-listing";
    const detail = `/en/espace/admin/professionnels/${slug}`;

    await signInAdmin(page);
    await page.goto("/en/espace/admin/professionnels");
    await page.getByRole("button", { name: manage.create.openProfessional }).click();
    await page.getByLabel(manage.create.name).fill(name);
    await page.getByLabel(manage.create.slug).fill(slug);
    await page.getByRole("button", { name: manage.create.submit }).click();
    await expect(page).toHaveURL(detail);
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(page.getByText(manage.status.current.replace("{status}", en.provider.status.draft))).toBeVisible();

    const tabs = page.getByRole("navigation", { name: manage.tabs.label });
    await tabs.getByRole("link", { name: manage.tabs.members }).click();
    await expect(page.getByText(manage.members.empty)).toBeVisible();

    await tabs.getByRole("link", { name: manage.tabs.edit }).click();
    await expect(page).toHaveURL(`${detail}?section=profile`);
    await expect(page.getByText(manage.editor.verificationNote)).toBeVisible();
    const headline = page.getByLabel(en.provider.headline).first();
    await headline.fill("Cardiologue à Casablanca");
    await page.getByRole("button", { name: en.provider.save, exact: true }).click();
    await page.reload();
    await expect(page.getByLabel(en.provider.headline).first()).toHaveValue("Cardiologue à Casablanca");

    await tabs.getByRole("link", { name: manage.tabs.overview }).click();
    const status = page.getByRole("region", { name: manage.status.title });
    await status.getByRole("button", { name: manage.status.actions.publish }).click();
    await page.getByRole("dialog").getByRole("button", { name: manage.status.actions.publish }).click();
    await expect(page.getByText(manage.status.done.publish.replace("{name}", name))).toBeVisible();
    await expect(page.getByText(manage.status.current.replace("{status}", en.provider.status.published))).toBeVisible();
    expect((await page.request.get(`/en/professionnel/${slug}`)).status()).toBe(200);

    await status.getByRole("button", { name: manage.status.actions.suspend }).click();
    const suspend = page.getByRole("dialog", { name: manage.status.titles.suspend });
    await suspend.getByRole("button", { name: manage.status.actions.suspend }).click();
    await expect(suspend.getByText(manage.status.reasonError)).toBeVisible();
    await suspend.getByLabel(manage.status.reason).fill("Duplicate of an existing listing");
    await suspend.getByRole("button", { name: manage.status.actions.suspend }).click();
    await expect(page.getByText(manage.status.done.suspend.replace("{name}", name))).toBeVisible();
    expect((await page.request.get(`/en/professionnel/${slug}`)).status()).toBe(404);
    await expect(page.getByText("Reason: Duplicate of an existing listing")).toBeVisible();

    await page.goto("/en/espace/admin/professionnels?view=published&status=suspended");
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
    await page.getByLabel(manage.statusFilter.label).selectOption("published");
    await expect(page).toHaveURL(/status=published/);
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);

    await page.goto(`${detail}?section=members`);
    await page.getByLabel(manage.members.accountReference).fill(reference);
    await page.getByRole("button", { name: manage.members.find }).click();
    await page.getByRole("button", { name: manage.members.addSubmit }).click();
    const roster = page.getByRole("table", { name: manage.members.roster });
    const row = roster.getByRole("row").filter({ hasText: reference });
    await expect(row.getByRole("cell", { name: manage.members.status.active, exact: true })).toBeVisible();

    await row.getByRole("button", { name: /Remove/ }).click();
    const removal = page.getByRole("dialog");
    await expect(removal.getByText(/last active owner/)).toBeVisible();
    await removal.getByRole("button", { name: manage.members.removeLastOwner }).click();
    await expect(row.getByRole("cell", { name: manage.members.status.archived, exact: true })).toBeVisible();

    await page.goto(`/ar/espace/admin/professionnels/${slug}?section=members`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: ar.adminListingManagement.members.title, exact: true })).toBeVisible();
  } finally {
    await providerContext.close();
  }
});

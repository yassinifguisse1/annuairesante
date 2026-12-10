import { expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { signInAdmin } from "./fixtures";

const manage = en.adminListingManagement;
const publicCopy = en.listingRequest;
const admin = en.adminRequests;

test("a public removal request reaches the admin queue and is resolved with a reason", async ({ browser, page }) => {
  const name = "Dr Request Target";
  const slug = "request-target-listing";

  await signInAdmin(page);
  await page.goto("/en/espace/admin/professionnels");
  await page.getByRole("button", { name: manage.create.openProfessional }).click();
  await page.getByLabel(manage.create.name).fill(name);
  await page.getByLabel(manage.create.slug).fill(slug);
  await page.getByRole("button", { name: manage.create.submit }).click();
  await expect(page).toHaveURL(`/en/espace/admin/professionnels/${slug}`);
  const status = page.getByRole("region", { name: manage.status.title });
  await status.getByRole("button", { name: manage.status.actions.publish }).click();
  await page.getByRole("dialog").getByRole("button", { name: manage.status.actions.publish }).click();
  await expect(page.getByText(manage.status.current.replace("{status}", en.provider.status.published))).toBeVisible();

  const visitorContext = await browser.newContext();
  try {
    const visitor = await visitorContext.newPage();
    await visitor.goto(`/en/professionnel/${slug}`);
    await visitor.getByRole("link", { name: publicCopy.link }).click();
    await expect(visitor).toHaveURL(`/en/professionnel/${slug}/demande`);
    await visitor.getByLabel(publicCopy.types.removal).check();
    await visitor.getByLabel(publicCopy.name).fill("Request Visitor");
    await visitor.getByLabel(publicCopy.email).fill("request-visitor@example.test");
    await visitor.getByLabel(publicCopy.message).fill("I closed this practice, please remove the listing.");
    await visitor.getByRole("button", { name: publicCopy.submit }).click();
    await expect(visitor.getByText(publicCopy.successTitle)).toBeVisible();
    expect(visitor.url()).not.toContain("request-visitor");
  } finally {
    await visitorContext.close();
  }

  await page.goto("/en/espace/admin/demandes?status=new&type=removal");
  await expect(page.getByRole("heading", { name: admin.title })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).first().click();
  await expect(page.getByText("request-visitor@example.test")).toBeVisible();
  await expect(page.getByText(admin.removalGuidance.title)).toBeVisible();

  await page.getByRole("textbox", { name: admin.notes.label }).fill("Confirmed by phone.");
  await page.getByRole("button", { name: admin.notes.add }).click();
  await expect(page.getByText("Confirmed by phone.")).toBeVisible();

  await page.getByRole("button", { name: admin.decision.actions.resolved }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(admin.decision.reason).fill("Listing archived after verification");
  await dialog.getByRole("button", { name: admin.decision.confirm.resolved }).click();
  await expect(page.getByTestId("request-status")).toHaveText(admin.statuses.resolved);
  await expect(page.getByText("Listing archived after verification").first()).toBeVisible();

  // Resolving never unpublishes the listing on its own.
  expect((await page.request.get(`/en/professionnel/${slug}`)).status()).toBe(200);

  await page.goto("/en/espace/admin/demandes?status=resolved");
  await expect(page.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
});

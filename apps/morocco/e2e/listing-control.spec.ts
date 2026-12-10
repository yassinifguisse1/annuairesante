import { expect, test, type Page } from "@playwright/test";

import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";

const manage = en.adminListingManagement;
const control = en.provider.listingControl;
const pdf = Buffer.from("%PDF-1.4\nSynthetic listing-control fixture\n%%EOF\n");
const unique = Date.now().toString(36);

function statusRegion(page: Page) {
  return page.getByRole("region", { name: manage.status.title });
}

test("renaming a verified Professional drops the public Verified badge", async ({ browser, page }) => {
  const slug = `e2e-rename-${unique}`;
  const name = "Dr E2E Rename Before";
  const renamed = "Dr E2E Rename After";
  const statement = `Listing-control verification ${unique}.`;

  await registerProvider(page, `rename-${unique}@example.test`);
  const listing = await createListing(page, "professional", name, slug);

  // Send a professional verification request with its required document.
  await page.goto(`${listing}?section=verification`);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file" }).click();
  await (await chooser).setFiles({ name: "authorization.pdf", mimeType: "application/pdf", buffer: pdf });
  await page.getByRole("textbox", { name: /Add a short note/ }).fill(statement);
  await page.getByRole("form", { name: "Verify your professional profile" })
    .getByRole("button", { name: en.verification.submit }).click();
  await expect(page.getByRole("heading", { name: "Request sent for review" })).toBeVisible();

  const administrator = await browser.newContext();
  try {
    const admin = await administrator.newPage();
    await signInAdmin(admin);
    await admin.goto("/en/espace/admin/verification?type=professional");
    const request = admin.getByRole("article").filter({ hasText: statement });
    await request.getByRole("button", { name: en.verification.admin.approve }).click();
    await admin.getByRole("dialog", { name: "Confirm approval" })
      .getByRole("button", { name: en.verification.admin.confirmApproval }).click();
    await expect(page.getByText("Professional verified", { exact: true })).toBeVisible();

    // Publish it so the badge is public.
    await admin.goto(`/en/espace/admin/professionnels/${slug}`);
    await statusRegion(admin).getByRole("button", { name: manage.status.actions.publish }).click();
    await admin.getByRole("dialog").getByRole("button", { name: manage.status.actions.publish }).click();
    await expect(admin.getByText(manage.status.done.publish.replace("{name}", name))).toBeVisible();
  } finally {
    await administrator.close();
  }

  await page.goto(`/en/professionnel/${slug}`);
  await expect(page.getByText(en.profile.verified, { exact: true }).first()).toBeVisible();

  // Rename as the owner: the warning must be accepted before saving.
  await page.goto(`/en/espace/compte?professional=${slug}&section=profile`);
  await page.getByLabel(en.provider.publicName).fill(renamed);
  const warning = page.getByTestId("rename-verification-warning");
  await expect(warning).toContainText(control.renameWarning);
  const save = page.getByRole("button", { name: en.provider.save, exact: true });
  await expect(save).toBeDisabled();
  await warning.getByLabel(control.renameAcknowledge).check();
  await save.click();
  await expect(warning).toHaveCount(0);

  await page.goto(`/en/professionnel/${slug}`);
  await expect(page.getByRole("heading", { name: renamed, level: 1 })).toBeVisible();
  await expect(page.getByText(en.profile.verified, { exact: true })).toHaveCount(0);
});

test("an administrator requests changes with a reason and the provider sees it", async ({ browser, page }) => {
  const slug = `e2e-changes-${unique}`;
  const name = "Dr E2E Changes";
  const reason = `Add your practice address before publication (${unique}).`;

  await registerProvider(page, `changes-${unique}@example.test`);
  const listing = await createListing(page, "professional", name, slug);
  await page.getByRole("button", { name: en.provider.submitForReview }).click();
  await expect(page.getByText(en.provider.submitted)).toBeVisible();

  const administrator = await browser.newContext();
  try {
    const admin = await administrator.newPage();
    await signInAdmin(admin);
    await admin.goto(`/en/espace/admin/professionnels/${slug}`);
    await statusRegion(admin).getByRole("button", { name: manage.status.actions.requestChanges }).click();
    const dialog = admin.getByRole("dialog", { name: manage.status.titles.requestChanges });
    await dialog.getByRole("button", { name: manage.status.actions.requestChanges }).click();
    await expect(dialog.getByText(manage.status.reasonError)).toBeVisible();
    await dialog.getByLabel(manage.status.reason).fill(reason);
    await dialog.getByRole("button", { name: manage.status.actions.requestChanges }).click();
    await expect(admin.getByText(manage.status.done.requestChanges.replace("{name}", name))).toBeVisible();
  } finally {
    await administrator.close();
  }

  await page.goto(listing);
  const notice = page.getByTestId("listing-status-notice");
  await expect(notice).toContainText(control.notice.changes_requested);
  await expect(notice).toContainText(reason);
  await expect(page.getByRole("button", { name: en.provider.submitForReview })).toBeVisible();
});

test("the owner deletes a draft created by mistake after confirming", async ({ page }) => {
  const slug = `e2e-delete-${unique}`;
  const name = `Dr E2E Delete ${unique}`;

  await registerProvider(page, `delete-${unique}@example.test`);
  const listing = await createListing(page, "professional", name, slug);
  await page.goto(listing);

  await page.getByRole("button", { name: control.delete.trigger }).click();
  const dialog = page.getByRole("dialog", { name: control.delete.title });
  await expect(dialog).toContainText(control.delete.description.replace("{name}", name));
  await dialog.getByRole("button", { name: control.cancel }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: control.delete.trigger }).click();
  await dialog.getByRole("button", { name: control.delete.confirm }).click();
  await expect(page).toHaveURL(/\/en\/espace(?:\/compte)?(?:\?|$)/);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);

  await page.goto(listing);
  await expect(page.getByRole("button", { name: control.delete.trigger })).toHaveCount(0);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
});

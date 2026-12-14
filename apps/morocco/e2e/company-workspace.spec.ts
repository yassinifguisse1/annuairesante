import { devices, expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { createListing, registerProvider } from "./fixtures";
import { assertAnonymousLoopbackConvex } from "./local-convex";

const slug = "e2e-company-workspace";
const workspace = `/en/espace/entreprise/${slug}`;
const roles = en.provider.customRoles;
const permissions = en.provider.permissions.items;

test("A Company Owner edits listing details in the workspace and manages custom roles", async ({ browser, page }) => {
  test.setTimeout(150_000);
  assertAnonymousLoopbackConvex();
  await registerProvider(page, "company-workspace-owner@example.test");
  await createListing(page, "company", "Company workspace browser test", slug);

  await test.step("Listing details opens every editor section inside the workspace", async () => {
    await page.locator("aside summary", { hasText: en.provider.nav.listingDetails }).click();
    for (const section of ["categories", "services", "branches", "coverage", "contacts", "affiliations", "practical", "profile"]) {
      await page.locator(`aside a[href$="${workspace}?section=${section}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`${workspace}\\?section=${section}$`));
      await expect(page.locator(`aside a[aria-current="page"][href$="section=${section}"]`)).toBeVisible();
    }
    await page.screenshot({ path: "test-results/company-details.png" });
    const equipment = page.locator(`aside a[href$="${workspace}?section=equipment"]`);
    await expect(equipment).toHaveCount(1);
    await equipment.click();
    await expect(page.getByRole("heading", { name: en.provider.nav.equipment, level: 2 })).toBeVisible();
    await expect(page.locator('[data-slot="provider-profile-navigation"]')).toHaveCount(0);
    await page.goBack();
    await page.getByRole("button", { name: en.provider.profilePreview.openButton }).click();
    const preview = page.getByRole("dialog", { name: en.provider.profilePreview.title });
    await expect(preview.getByRole("heading", { name: "Company workspace browser test" })).toBeVisible();
    await page.screenshot({ path: "test-results/company-preview.png" });
    await preview.getByRole("button", { name: en.provider.profilePreview.close }).first().click();
    await expect(preview).toBeHidden();
  });

  await test.step("The previous account editor link still opens the company editor", async () => {
    await page.goto(`/en/espace/compte?company=${slug}&section=services`);
    await expect(page.getByRole("button", { name: en.provider.profilePreview.openButton })).toBeVisible();
  });

  const invite = page.getByRole("form", { name: en.companyInvitation.inviteTitle });
  const section = page.getByRole("region", { name: roles.title });
  await test.step("A role created in the invite form is selected and keeps the typed email", async () => {
    await page.goto(`${workspace}/members`);
    await page.getByRole("button", { name: en.companyInvitation.invite, exact: true }).click();
    await invite.getByLabel(en.companyInvitation.email, { exact: true }).fill("receptionist@example.test");
    await invite.getByRole("button", { name: roles.createRole }).click();
    const fields = invite.getByRole("group", { name: roles.createTitle });
    await fields.getByLabel(roles.name, { exact: true }).fill("Manager");
    await fields.getByRole("checkbox", { name: permissions.leadsManage.label, exact: true }).check();
    await fields.getByRole("button", { name: roles.create, exact: true }).click();
    await expect(fields.getByRole("alert")).toHaveText(roles.errors.reserved);
    await fields.getByLabel(roles.name, { exact: true }).fill("Receptionist");
    await fields.getByRole("button", { name: roles.create, exact: true }).click();
    await expect(fields).toBeHidden();
    await expect(invite.getByLabel(en.companyInvitation.role, { exact: true }).locator("option:checked")).toHaveText("Receptionist");
    await expect(invite.getByLabel(en.companyInvitation.email, { exact: true })).toHaveValue("receptionist@example.test");
    await page.screenshot({ path: "test-results/company-roles.png", fullPage: true });
    await invite.getByRole("button", { name: en.companyInvitation.sendInvitation, exact: true }).click();
    await expect(page.getByText("receptionist@example.test")).toBeVisible();
    await expect(page.getByText(/Receptionist\u2069? ·/)).toBeVisible();
  });

  await test.step("A role in use cannot be deleted, and an edit reaches its pending invitation", async () => {
    await section.getByRole("button", { name: "Delete the Receptionist role" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: roles.deleteConfirm }).click();
    await expect(dialog.getByText(roles.errors.inUse)).toBeVisible();
    await dialog.getByRole("button", { name: roles.cancel, exact: true }).click();
    await section.getByRole("button", { name: "Edit the Receptionist role" }).click();
    const fields = section.getByRole("group", { name: "Edit the Receptionist role" });
    await fields.getByLabel(roles.name, { exact: true }).fill("Front desk");
    await fields.getByRole("button", { name: roles.save, exact: true }).click();
    await expect(section.getByText(roles.updated)).toBeVisible();
    await expect(page.getByText(/Front desk\u2069? ·/)).toBeVisible();
  });

  await test.step("Mobile and Arabic layouts do not overflow", async () => {
    const context = await browser.newContext({ ...devices["Pixel 7"], storageState: await page.context().storageState() });
    const mobile = await context.newPage();
    for (const [name, path] of [["members", `/ar/espace/entreprise/${slug}/members`], ["equipment", `/ar/espace/entreprise/${slug}?section=equipment`]] as const) {
      await mobile.goto(path);
      await expect(mobile.getByRole("heading", { level: 1 })).toBeVisible();
      await mobile.screenshot({ path: `test-results/company-mobile-ar-${name}.png`, fullPage: true });
      expect(await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
    await context.close();
  });
});

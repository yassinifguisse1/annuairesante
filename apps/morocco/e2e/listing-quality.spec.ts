import { expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { signInAdmin } from "./fixtures";

const manage = en.adminListingManagement;
const copy = en.adminQuality;

test("a bare draft shows up under a quality filter and its edit link opens the right editor section", async ({ page }) => {
  const name = "Dr Quality Gap";
  const slug = "quality-gap-listing";

  await signInAdmin(page);
  await page.goto("/en/espace/admin/professionnels");
  await page.getByRole("button", { name: manage.create.openProfessional }).click();
  await page.getByLabel(manage.create.name).fill(name);
  await page.getByLabel(manage.create.slug).fill(slug);
  await page.getByRole("button", { name: manage.create.submit }).click();
  await expect(page).toHaveURL(`/en/espace/admin/professionnels/${slug}`);

  await page.goto("/en/espace/admin");
  const quality = page.getByRole("region", { name: en.workspace.admin.dashboard.quality.title });
  await quality.getByRole("link", { name: new RegExp(en.workspace.admin.dashboard.quality.views.no_contact) }).click();
  await expect(page).toHaveURL(/\/en\/espace\/admin\/qualite\?view=no_contact$/);

  await expect(page.getByRole("heading", { name: copy.title, level: 1 })).toBeVisible();
  const table = page.getByRole("table", { name: copy.views.no_contact });
  const row = table.getByRole("row").filter({ hasText: slug });
  await expect(row).toBeVisible();

  await page.getByLabel(copy.filters.view).selectOption("missing_location");
  await expect(page).toHaveURL(/view=missing_location/);
  await page.getByRole("table", { name: copy.views.missing_location }).getByRole("row").filter({ hasText: slug })
    .getByRole("link", { name: new RegExp(copy.table.edit) }).click();
  await expect(page).toHaveURL(`/en/espace/admin/professionnels/${slug}?section=coverage`);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});

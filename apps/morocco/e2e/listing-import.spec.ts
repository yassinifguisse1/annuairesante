import { expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { signInAdmin } from "./fixtures";
import { runLocalConvex } from "./local-convex";

const copy = en.adminImport;

test.beforeAll(() => {
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
});

test("an administrator dry-runs a professionals CSV, then imports only the valid rows as drafts", async ({ page }) => {
  const csv = [
    "slug,display_name,profession,specialty,city,phone",
    "csv-import-amina,Dr CSV Amina,medecin,cardiologue,casablanca,0522123456",
    "csv-import-bad-city,Dr CSV Nowhere,medecin,,atlantis,0522123457",
    "csv-import-bad-phone,Dr CSV Phone,medecin,,rabat,12345",
  ].join("\n");

  await signInAdmin(page);
  await page.goto("/en/espace/admin/professionnels");
  await page.getByRole("link", { name: en.adminListingManagement.create.importCsv }).click();
  await expect(page).toHaveURL(/\/en\/espace\/admin\/import\?type=professional$/);
  await expect(page.getByRole("heading", { name: copy.title, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.template.download })).toHaveAttribute("download", "professional-import-template.csv");

  await page.getByLabel(copy.wizard.choose).setInputFiles({ name: "pros.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("1 row is valid, 2 rows have errors, 0 rows have warnings.")).toBeVisible();
  await expect(page.getByTestId("import-row-3")).toContainText(copy.issues.unknown_city);
  await expect(page.getByTestId("import-row-4")).toContainText(copy.issues.invalid_phone);
  // The dry run saved nothing.
  expect((await page.request.get("/en/espace/admin/professionnels/csv-import-amina")).status()).toBe(404);

  await page.getByRole("button", { name: "Import 1 valid row" }).click();
  await expect(page.getByText("Import finished: 1 listing created, 2 rows skipped.")).toBeVisible();

  const history = page.getByRole("region", { name: copy.history.title });
  await expect(history.getByText("pros.csv")).toBeVisible();
  await history.getByRole("button", { name: copy.history.showRows }).first().click();
  await expect(history.getByText(copy.issues.unknown_city).first()).toBeVisible();

  await page.goto("/en/espace/admin/professionnels/csv-import-amina");
  await expect(page.getByRole("heading", { name: "Dr CSV Amina", level: 1 })).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: en.adminListingManagement.status.title })
      .getByText(en.adminListingManagement.status.current.replace("{status}", en.provider.status.draft)),
  ).toBeVisible();
});

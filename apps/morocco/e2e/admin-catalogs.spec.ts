import { expect, test, type Page } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { signInAdmin } from "./fixtures";
import { runLocalConvex } from "./local-convex";

async function expectCanonical(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `http://localhost:3100${path}`,
  );
}

async function expectMobileRtl(page: Page, path: string, heading: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
}

test("adds geography and keeps a reviewed City URL after a label change", async ({ page }) => {
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  await signInAdmin(page);
  await expectCanonical(page, "/en/villes/casablanca");

  const m = en.adminGeography;
  const route = "/en/espace/admin/geographie";
  await page.goto(route);
  const addRegion = page.getByRole("button", { name: m.add.regions, exact: true });
  await addRegion.focus();
  await addRegion.press("Enter");
  const create = page.getByRole("dialog", { name: m.add.regions });
  await create.getByLabel(m.nameFr).fill("Région test des plaines");
  await create.getByLabel(m.nameAr).fill("جهة السهول التجريبية");
  await create.getByLabel(m.nameEn).fill("Plains test region");
  await create.getByLabel(m.slug).fill("e2e-plains-region");
  await create.getByRole("button", { name: m.create, exact: true }).click();
  await expect(create).toHaveCount(0);
  await expect(page.getByText("Plains test region", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: m.sections.provinces, exact: true }).click();
  await page.getByRole("button", { name: m.add.provinces, exact: true }).click();
  const createProvince = page.getByRole("dialog", { name: m.add.provinces });
  await createProvince.getByRole("combobox", { name: m.region, exact: true }).selectOption({ label: "Plains test region" });
  await createProvince.getByLabel(m.nameFr).fill("Province test des plaines");
  await createProvince.getByLabel(m.nameAr).fill("إقليم السهول التجريبي");
  await createProvince.getByLabel(m.nameEn).fill("Plains test province");
  await createProvince.getByLabel(m.slug).fill("e2e-plains-province");
  await createProvince.getByRole("button", { name: m.create, exact: true }).click();
  await expect(createProvince).toHaveCount(0);
  await page.getByLabel(en.adminConfiguration.common.search).fill("e2e-plains-province");
  await expect(page.getByText("Plains test province", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: m.sections.regions, exact: true }).click();
  await page.getByRole("button", { name: "Edit Plains test region", exact: true }).click();
  const regionEditor = page.getByRole("dialog", { name: "Edit Plains test region", exact: true });
  await regionEditor.getByRole("combobox", { name: m.status, exact: true }).selectOption("inactive");
  await regionEditor.getByRole("button", { name: m.save, exact: true }).click();
  await expect(regionEditor.getByRole("alert")).toHaveText(m.errors.dependencies);
  await regionEditor.getByRole("button", { name: en.adminConfiguration.common.cancel, exact: true }).click();

  await page.getByRole("link", { name: m.sections.cities, exact: true }).click();
  await page.getByRole("button", { name: "Edit Casablanca", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit Casablanca", exact: true });
  await edit.getByLabel(m.nameEn).fill("Casablanca Atlantic");
  await edit.getByRole("button", { name: m.save, exact: true }).click();
  await expect(edit).toHaveCount(0);

  await expectCanonical(page, "/en/villes/casablanca");
  // The city page heading is editorial copy that names the reviewed City.
  await expect(page.getByRole("heading", { name: / in Casablanca Atlantic$/, level: 1 })).toBeVisible();
  await expectCanonical(page, "/fr/villes/casablanca");
  await expect(page.getByRole("heading", { name: / à Casablanca$/, level: 1 })).toBeVisible();
  await expectMobileRtl(page, "/ar/espace/admin/geographie", ar.adminGeography.title);
});

test("adds and deactivates taxonomy records while preserving Specialty URLs", async ({ page }) => {
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
  await signInAdmin(page);
  await expectCanonical(page, "/en/professionnels-de-sante/cardiologue");

  const route = "/en/espace/admin/taxonomies";
  await page.goto(route);
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  const create = page.getByRole("dialog");
  await create.getByLabel("Machine key").fill("sleep-coordinator");
  await create.getByLabel("Public slug").fill("e2e-sleep-coordinator");
  await create.getByLabel("French name").fill("Coordinateur du sommeil");
  await create.getByLabel("Arabic name").fill("منسق طب النوم");
  await create.getByLabel("English name").fill("Sleep medicine coordinator");
  await create.getByRole("spinbutton", { name: "Sort order" }).fill("10");
  await create.getByRole("button", { name: "Create record", exact: true }).click();
  await expect(create).toHaveCount(0);
  await page.getByLabel("Search catalog").fill("e2e-sleep-coordinator");
  await page.getByRole("button", { name: "Edit Sleep medicine coordinator", exact: true }).click();
  const edit = page.getByRole("dialog");
  const sortOrder = edit.getByRole("spinbutton", { name: "Sort order" });
  await expect(sortOrder).toHaveValue("10");
  await sortOrder.fill("");
  await edit.getByRole("combobox", { name: "Status", exact: true }).selectOption("inactive");
  await edit.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(edit).toHaveCount(0);
  const profession = page.getByRole("listitem").filter({ hasText: "Sleep medicine coordinator" });
  await expect(profession.getByText("Inactive", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit Sleep medicine coordinator", exact: true }).click();
  await expect(sortOrder).toHaveValue("");
  await edit.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.getByRole("link", { name: "Specialties", exact: true }).click();
  await page.getByLabel("Search catalog").fill("cardiologue");
  await page.getByRole("button", { name: "Edit Cardiology", exact: true }).click();
  await edit.getByLabel("English name").fill("Adult cardiology");
  await edit.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(edit).toHaveCount(0);

  await expectCanonical(page, "/en/professionnels-de-sante/cardiologue");
  await expect(page.getByRole("heading", { name: /adult cardiology/i, level: 1 })).toBeVisible();
  await expectMobileRtl(page, "/ar/espace/admin/taxonomies", ar.adminConfiguration.taxonomies.title);
  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain("/espace/admin/");
});

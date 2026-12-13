import { expect, test } from "@playwright/test";

import { runLocalConvex } from "./local-convex";

test.beforeAll(() => {
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
});

test("every home page and footer link opens a page", async ({ page }) => {
  test.setTimeout(240_000);
  for (const locale of ["fr", "ar", "en"]) {
    await page.goto(`/${locale}`);
    const hrefs = await page
      .locator("main a[href], footer a[href]")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    for (const href of new Set(hrefs)) {
      if (href.startsWith("#")) {
        await expect(page.locator(`[id="${href.slice(1)}"]`), `${locale} ${href}`).toHaveCount(1);
        continue;
      }
      if (!href.startsWith("/")) continue;
      const response = await page.request.get(href.split("#")[0]!);
      expect(response.status(), href).toBe(200);
    }
  }
});

test("About and Contact open from the footer, and pages carry an icon and a sharing image", async ({ page }) => {
  await page.goto("/en");
  await page.locator("footer").getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "About Annuaire Santé" })).toBeVisible();
  await page.locator("footer").getByRole("link", { name: "Contact Us", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Contact Us" })).toBeVisible();

  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await page.request.get(new URL(image!).pathname)).status()).toBe(200);
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect((await page.request.get(icon!)).status()).toBe(200);
});

test("pages with the search form fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/fr", "/fr/recherche?q=lit", "/ar/recherche", "/fr/villes/casablanca", "/fr/contact", "/ar/a-propos"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The page clips its overflow, so measure the form controls themselves.
    const overflow = await page.evaluate(() => {
      const row = document.querySelector("main fieldset");
      return Math.max(document.documentElement.scrollWidth, row?.getBoundingClientRect().right ?? 0);
    });
    expect(overflow, path).toBeLessThanOrEqual(375);
  }
});

test("the sign-in page title follows the form on screen", async ({ page }) => {
  await page.goto("/en/connexion?mode=register");
  await expect(page).toHaveTitle("Create Account | Annuaire Santé Morocco");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveTitle("Sign In | Annuaire Santé Morocco");
});

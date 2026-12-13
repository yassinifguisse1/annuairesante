import { deflateSync, crc32 } from "node:zlib";

import { devices, expect, test, type Page } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";
import { assertAnonymousLoopbackConvex, runLocalConvex } from "./local-convex";

/** A company presents the equipment it sells or rents as products, and visitors open their pages. */

const suffix = Date.now().toString(36);
const copy = en.provider.equipmentSettings;
const capability = en.provider.capability;

const product = en.companyProfile.product;
const category = { nameEn: "Medical Equipment Rental", slug: "location-materiel" };

function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const frame = Buffer.alloc(body.length + 8);
  frame.writeUInt32BE(data.length, 0);
  body.copy(frame, 4);
  frame.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
  return frame;
}

function photo(name: string, color: [number, number, number], size = 240) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolour
  const row = Buffer.from([0, ...Array.from({ length: size }, () => color).flat()]);
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: size }, () => row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { name, mimeType: "image/png", buffer };
}

async function openNewProduct(page: Page) {
  await page.getByRole("button", { name: en.provider.addEquipment, exact: true }).click();
  const form = page.getByRole("form", { name: copy.newTitle });
  await expect(form.getByRole("checkbox", { checked: true })).toHaveCount(0);
  return form;
}

test("a company sells and rents products that visitors open and ask about", async ({ browser, page }) => {
  test.setTimeout(240_000);
  assertAnonymousLoopbackConvex();
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  const name = `Equipment Shop ${suffix}`;
  const slug = `e2e-equipment-${suffix}`;
  const wheelchairPage = `/en/entreprise/${slug}/materiel/folding-wheelchair-x200`;
  await registerProvider(page, `equipment-owner-${suffix}@example.test`);
  const workspace = await createListing(page, "company", name, slug);

  await test.step("The company adds a wheelchair with photos and a price, and a bed to rent", async () => {
    await page.goto(workspace);
    await page.locator(`aside a[href$="section=equipment"]`).click();
    await expect(page.getByText(copy.notPublished)).toBeVisible();
    const form = await openNewProduct(page);
    const submit = form.getByRole("button", { name: en.provider.addEquipment, exact: true });
    await form.getByLabel(en.provider.equipmentType).selectOption({ label: "Wheelchair" });
    await expect(submit).toBeDisabled();
    await form.getByLabel(copy.name).fill("Folding wheelchair X200");
    await form.getByLabel(copy.brand).fill("Medica");
    await form.getByRole("checkbox", { name: capability.offersSale }).check();
    await form.getByRole("checkbox", { name: capability.offersDelivery }).check();
    await form.getByLabel(copy.salePrice).fill("1500");
    await form.getByRole("tab", { name: en.provider.locale.en }).click();
    await form.getByRole("textbox", { name: copy.productDescription }).fill("Light frame, folds flat.");
    await page.getByTestId("product-photo-input").setInputFiles([photo("teal.png", [8, 127, 120]), photo("blue.png", [63, 79, 160])]);
    await expect(form.getByTestId("product-photo")).toHaveCount(2);
    await form.getByRole("button", { name: copy.moveEarlier.replace("{number}", "2") }).click();
    // Nobody needs to know the size rules: a huge and a tiny photo are adapted.
    await page.getByTestId("product-photo-input").setInputFiles([
      photo("huge.png", [200, 80, 40], 7000),
      photo("tiny.png", [90, 90, 90], 24),
      { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not a picture") },
    ]);
    await expect(form.getByTestId("product-photo")).toHaveCount(4, { timeout: 30_000 });
    await expect(form.getByRole("alert")).toContainText("broken.png");
    await page.screenshot({ path: "test-results/equipment-form.png", fullPage: true });
    await submit.click();
    await expect(form).toBeHidden({ timeout: 30_000 });
    const card = page.getByRole("article").filter({ hasText: "Folding wheelchair X200" });
    await expect(card.getByText("1,500")).toBeVisible();
    await expect(card.locator("img")).toBeVisible();

    const bed = await openNewProduct(page);
    await bed.getByLabel(en.provider.equipmentType).selectOption({ label: "Hospital Bed" });
    await bed.getByRole("checkbox", { name: capability.offersRental }).check();
    await bed.getByLabel(copy.rentalPrice).fill("400");
    await bed.getByRole("button", { name: en.provider.addEquipment, exact: true }).click();
    await expect(bed).toBeHidden();
    await expect(page.getByRole("article").filter({ hasText: "Hospital Bed" })).toContainText("/ month");
    await page.screenshot({ path: "test-results/equipment-list.png", fullPage: true });

    // Equipment missing from the catalogue only needs a name.
    const own = await openNewProduct(page);
    await own.getByLabel(en.provider.equipmentType).selectOption({ label: copy.notListed });
    await own.getByRole("checkbox", { name: capability.offersRental }).check();
    await expect(own.getByText(en.provider.errors.equipmentNameRequired)).toBeVisible();
    await expect(own.getByRole("button", { name: en.provider.addEquipment, exact: true })).toBeDisabled();
    await own.getByLabel(copy.name).fill("Electric tilt table");
    await own.getByRole("button", { name: en.provider.addEquipment, exact: true }).click();
    await expect(own).toBeHidden();
    await expect(page.getByRole("article").filter({ hasText: "Electric tilt table" })).toBeVisible();
  });

  await test.step("The company picks its category and adds a service the catalogue lacks", async () => {
    await page.goto(`${workspace}?section=categories`);
    await page.getByRole("button", { name: en.provider.addCategory, exact: true }).first().click();
    await page.getByLabel(en.provider.settings.category).selectOption({ label: category.nameEn });
    await page.locator("form").getByRole("button", { name: en.provider.addCategory, exact: true }).click();
    await expect(page.getByText(en.provider.isPrimary, { exact: true })).toBeVisible();
    await page.goto(`${workspace}?section=services`);
    const services = en.provider.customServices;
    await page.getByLabel(services.searchLabel).fill("Wheelchair fitting at home");
    await page.getByRole("button", { name: services.addCustomButton.replace("{name}", "Wheelchair fitting at home") }).click();
    await expect(page.getByText(services.customBadge, { exact: true })).toBeVisible();
    await page.screenshot({ path: "test-results/company-custom-service.png", fullPage: true });
  });

  await test.step("A draft company's product page is not public, then an administrator publishes it", async () => {
    expect((await page.request.get(wheelchairPage)).status()).toBe(404);
    await page.goto(workspace);
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();
    const administrator = await browser.newContext();
    const review = await administrator.newPage();
    await signInAdmin(review);
    await review.goto("/en/espace/admin/entreprises");
    await review.getByRole("row").filter({ hasText: name }).getByRole("link", { name: "Review listing" }).click();
    await review.getByRole("button", { name: "Publish company" }).click();
    await review.getByRole("dialog").getByRole("button", { name: "Publish company" }).click();
    await expect(review.getByRole("link", { name: "View public listing" })).toBeVisible();
    await administrator.close();
  });

  const visitor = await browser.newContext();
  const site = await visitor.newPage();
  await test.step("A visitor opens the product from the company page and sends a request", async () => {
    await site.goto(`/en/entreprise/${slug}`);
    await expect(site.getByRole("main").getByText("Wheelchair fitting at home")).toBeVisible();
    await site.getByRole("link", { name: "Folding wheelchair X200" }).scrollIntoViewIfNeeded();
    await site.screenshot({ path: "test-results/equipment-profile.png", fullPage: true });
    await site.getByRole("link", { name: "Folding wheelchair X200" }).click();
    await expect(site).toHaveURL(new RegExp(`${wheelchairPage}$`));
    await expect(site.getByRole("heading", { level: 1, name: "Folding wheelchair X200" })).toBeVisible();
    await expect(site.getByText("Light frame, folds flat.")).toBeVisible();
    await expect(site.getByText("1,500")).toBeVisible();
    const thumbnails = site.getByRole("list", { name: product.photos.replace("{name}", "Folding wheelchair X200") });
    const main = site.locator("article img").first();
    const before = await main.getAttribute("src");
    await thumbnails.getByRole("button").nth(1).click();
    await expect(main).not.toHaveAttribute("src", before ?? "");
    await expect.poll(() => main.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    expect(await site.locator('script[type="application/ld+json"]').first().textContent()).toContain('"price":1500');
    await site.screenshot({ path: "test-results/product-page.png", fullPage: true });
    await expect(site.getByLabel(en.leadForm.message)).toHaveValue(/Folding wheelchair X200/);
    await site.getByLabel(en.leadForm.name, { exact: true }).fill("Visitor");
    await site.getByLabel(en.leadForm.email, { exact: true }).fill("visitor@example.test");
    await site.getByRole("button", { name: en.leadForm.submit, exact: true }).click();
    await expect(site.getByText(en.leadForm.success)).toBeVisible();
  });

  await test.step("The equipment page shows the product, and its filters match the offer", async () => {
    await site.goto("/en/materiel-medical/fauteuil-roulant");
    const offered = site.getByRole("region", { name: product.typeHeading });
    await expect(offered.getByRole("article").filter({ hasText: name })).toHaveCount(1);
    await site.screenshot({ path: "test-results/equipment-type.png" });
    const card = site.getByRole("article").filter({ hasText: name });
    await site.goto("/en/materiel-medical/fauteuil-roulant?sale=true");
    await expect(offered).toHaveCount(0);
    await expect(card).toHaveCount(1);
    await site.goto("/en/materiel-medical/fauteuil-roulant?rental=true");
    await expect(site.getByRole("heading", { name: en.companyDirectory.results.emptyTitle })).toBeVisible();
    await site.goto("/en/materiel-medical/lit-medicalise?rental=true");
    await expect(card).toHaveCount(1);
  });

  await test.step("The site search finds the product by its brand and name", async () => {
    for (const type of ["tous", "materiel-services"]) {
      await site.goto(`/en/recherche?type=${type}&q=${encodeURIComponent("medica folding x200")}`);
      const found = site.getByRole("region", { name: en.searchResults.products });
      await expect(found.getByRole("article").filter({ hasText: name })).toHaveCount(1);
      await expect(site.getByRole("heading", { name: en.professionalDirectory.results.emptyTitle })).toHaveCount(0);
      await expect(site.getByRole("heading", { name: en.companyDirectory.results.emptyTitle })).toHaveCount(0);
    }
    await site.getByRole("article").filter({ hasText: name }).getByRole("link", { name: "Folding wheelchair X200" }).click();
    await expect(site).toHaveURL(new RegExp(`${wheelchairPage}$`));
  });

  await test.step("Equipment missing from the catalogue is found too, and has its own page", async () => {
    await site.goto("/en/recherche?type=tous&q=tilt%20table");
    await site.screenshot({ path: "test-results/product-search.png", fullPage: true });
    await site.getByRole("article").filter({ hasText: name }).getByRole("link", { name: "Electric tilt table" }).click();
    await expect(site).toHaveURL(new RegExp(`/en/entreprise/${slug}/materiel/electric-tilt-table$`));
    await expect(site.getByRole("heading", { level: 1, name: "Electric tilt table" })).toBeVisible();
    await site.screenshot({ path: "test-results/custom-product-page.png", fullPage: true });
  });

  await test.step("The company's category has its own page, linked from the directory", async () => {
    await site.goto("/en/entreprises");
    await site.locator(`main a[href$="/entreprises/${category.slug}"]`).first().click();
    await expect(site).toHaveURL(new RegExp(`/en/entreprises/${category.slug}$`));
    await expect(site.getByRole("heading", { level: 1 })).toContainText(category.nameEn);
    await expect(site.getByRole("article").filter({ hasText: name })).toHaveCount(1);
    await expect(site.locator('meta[name="robots"]')).toHaveAttribute("content", /^index/);
    await site.screenshot({ path: "test-results/company-category.png", fullPage: true });
    // One company is too few for a city page in search engines.
    expect((await site.goto(`/en/entreprises/${category.slug}/casablanca`))?.status()).toBe(200);
    await expect(site.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    for (const path of ["/en/entreprises/unknown-category", `/en/entreprises/${category.slug}/unknown-city`]) {
      expect((await site.goto(path))?.status()).toBe(404);
    }
  });

  await test.step("On a short page the footer rests on the bottom of the window", async () => {
    await site.setViewportSize({ width: 1440, height: 1800 });
    for (const path of [`/en/entreprise/${slug}/materiel`, `/ar/entreprise/${slug}/materiel`]) {
      expect((await site.goto(path))?.status()).toBe(404);
      const footer = site.locator("footer").last();
      await expect(footer).toBeVisible();
      const gap = await footer.evaluate((node) => window.innerHeight - node.getBoundingClientRect().bottom);
      expect(Math.abs(gap)).toBeLessThanOrEqual(1);
    }
    await site.screenshot({ path: "test-results/not-found-footer.png" });
    // On a long page it stays after the content.
    await site.setViewportSize({ width: 1280, height: 600 });
    await site.goto(wheelchairPage);
    const top = await site.locator("footer").last().evaluate((node) => node.getBoundingClientRect().top - document.querySelector("article")!.getBoundingClientRect().bottom);
    expect(top).toBeGreaterThanOrEqual(0);
  });

  await test.step("The company separates equipment requests from its other requests", async () => {
    const leads = en.leadsInbox;
    await site.goto(`/en/entreprise/${slug}`);
    await site.getByLabel(en.leadForm.name, { exact: true }).fill("General visitor");
    await site.getByLabel(en.leadForm.email, { exact: true }).fill("general@example.test");
    await site.getByLabel(en.leadForm.message).fill("What are your opening hours?");
    await site.getByRole("button", { name: en.leadForm.submit, exact: true }).click();
    await expect(site.getByText(en.leadForm.success)).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${workspace}/leads`);
    const table = page.getByRole("table");
    const productRow = table.getByRole("row").filter({ hasText: "visitor@example.test" });
    const generalRow = table.getByRole("row").filter({ hasText: "general@example.test" });
    const tag = productRow.getByTestId("lead-equipment");
    await expect(tag).toContainText("Folding wheelchair X200");
    const [opened] = await Promise.all([page.waitForEvent("popup"), tag.click()]);
    await expect(opened).toHaveURL(new RegExp(`${wheelchairPage}$`));
    await expect(opened.getByRole("heading", { level: 1, name: "Folding wheelchair X200" })).toBeVisible();
    await opened.close();
    await expect(generalRow).toBeVisible();
    await expect(generalRow.getByTestId("lead-equipment")).toHaveCount(0);
    await page.screenshot({ path: "test-results/leads-all.png" });
    const openLink = await productRow.getByRole("link", { name: leads.openRequest }).boundingBox();
    const tableBox = await table.locator("..").boundingBox();
    expect(openLink!.x + openLink!.width).toBeLessThanOrEqual(tableBox!.x + tableBox!.width);
    const type = page.getByLabel(leads.subject.label);
    await type.selectOption("other");
    await expect(page).toHaveURL(/subject=other/);
    await expect(productRow).toHaveCount(0);
    await expect(generalRow).toBeVisible();
    await type.selectOption("equipment");
    await expect(generalRow).toHaveCount(0);
    await expect(productRow).toBeVisible();
    await page.screenshot({ path: "test-results/leads-equipment.png" });
    await page.getByRole("link", { name: leads.viewPipeline, exact: true }).click();
    await expect(page).toHaveURL(/view=pipeline.*subject=equipment/);
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.getByTestId("lead-equipment")).toHaveCount(1);
    await expect(page.getByText("General visitor")).toHaveCount(0);
    const [fromCard] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("lead-equipment").click()]);
    await expect(fromCard).toHaveURL(new RegExp(`${wheelchairPage}$`));
    await fromCard.close();
    await page.screenshot({ path: "test-results/leads-pipeline.png" });
    await page.getByRole("link", { name: "Visitor", exact: true }).click();
    await expect(page.getByRole("heading", { name: leads.product.title })).toBeVisible();
    await expect(page.getByRole("link", { name: leads.product.view })).toHaveAttribute("href", wheelchairPage);
    await page.screenshot({ path: "test-results/lead-detail.png", fullPage: true });
  });
  await visitor.close();

  await test.step("A lead added by hand can name the equipment", async () => {
    const manual = en.leadsInbox.manual;
    await page.goto(`${workspace}/leads`);
    await page.getByRole("button", { name: manual.addButton }).first().click();
    const dialog = page.getByRole("dialog", { name: manual.title });
    await dialog.getByLabel(manual.contactName, { exact: true }).fill("Phone caller");
    await dialog.getByLabel(manual.contactPhone, { exact: true }).fill("0661234567");
    await dialog.getByLabel(manual.equipment).selectOption({ label: "Electric tilt table" });
    await dialog.getByLabel(manual.message).fill("Asked for a monthly price.");
    await page.screenshot({ path: "test-results/manual-lead.png" });
    await dialog.getByRole("button", { name: manual.submit }).click();
    await expect(dialog).toBeHidden();
    const row = page.getByRole("row").filter({ hasText: "Phone caller" });
    await expect(row.getByTestId("lead-equipment")).toContainText("Electric tilt table");
  });

  await test.step("The company renames the product and removes a photo; its address stays", async () => {
    await page.goto(`${workspace}?section=equipment`);
    await page.getByRole("button", { name: "Edit Folding wheelchair X200" }).click();
    const form = page.getByRole("form", { name: copy.editTitle });
    await form.getByLabel(copy.name).fill("Wheelchair X300");
    await form.getByRole("button", { name: copy.removePhoto.replace("{number}", "2") }).click();
    await form.getByRole("button", { name: en.provider.save, exact: true }).click();
    await expect(form).toBeHidden();
    await page.getByRole("link", { name: copy.viewPublicNamed.replace("{name}", "Wheelchair X300") }).click();
    await expect(page).toHaveURL(new RegExp(`${wheelchairPage}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Wheelchair X300" })).toBeVisible();
  });

  await test.step("The editor and the product page fit an Arabic phone", async () => {
    const context = await browser.newContext({ ...devices["Pixel 7"], storageState: await page.context().storageState() });
    const mobile = await context.newPage();
    const overflow = () => mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await mobile.goto(`/ar/espace/entreprise/${slug}?section=equipment`);
    await mobile.getByRole("button", { name: /Wheelchair X300/ }).first().click();
    await expect(mobile.getByRole("checkbox")).toHaveCount(5);
    await expect(mobile.getByTestId("product-photo")).toHaveCount(3);
    await mobile.screenshot({ path: "test-results/equipment-mobile-ar.png", fullPage: true });
    expect(await overflow()).toBeLessThanOrEqual(0);
    for (const [shot, path] of [
      ["services", `/ar/espace/entreprise/${slug}?section=services`],
      ["category", `/ar/entreprises/${category.slug}`],
      ["search", "/ar/recherche?type=tous&q=medica"],
    ] as const) {
      await mobile.goto(path);
      await expect(mobile.getByRole("heading", { level: 1 })).toBeVisible();
      await mobile.waitForLoadState("networkidle");
      await mobile.screenshot({ path: `test-results/${shot}-mobile-ar.png`, fullPage: true });
      expect(await overflow()).toBeLessThanOrEqual(0);
    }
    await mobile.goto(`/ar/espace/entreprise/${slug}/leads`);
    await mobile.getByRole("button", { name: ar.leadsInbox.manual.addButton }).first().click();
    await expect(mobile.getByLabel(ar.leadsInbox.manual.equipment)).toBeVisible();
    await mobile.screenshot({ path: "test-results/manual-lead-mobile-ar.png" });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await mobile.goto(wheelchairPage.replace("/en/", "/ar/"));
    await expect(mobile.getByRole("heading", { level: 1 })).toBeVisible();
    await mobile.screenshot({ path: "test-results/product-mobile-ar.png", fullPage: true });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await context.close();
  });
});

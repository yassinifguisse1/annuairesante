import { expect, test, type Browser, type Page } from "@playwright/test";

import ar from "../messages/ar.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";
import { readLatestEmail, runLocalConvex } from "./local-convex";

// Launch-readiness checks across the Provider listing lifecycle, public SEO,
// privacy boundaries, Claims, and Administrative Workspace authorization.
function siteOrigin() {
  return new URL(test.info().project.use.baseURL ?? "http://localhost:3100").origin;
}
const locales = ["fr", "ar", "en"] as const;
const suffix = Date.now().toString(36);

const publicPhone = "+212612345678";
const privateEmail = `private-${suffix}@example.test`;
const address = "12 Avenue Launch QA";

test.beforeAll(() => {
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
  runLocalConvex(["run", "professionals/seed:seedLanguages"]);
});

async function publishProfessional(browser: Browser, name: string) {
  const administrator = await browser.newContext();
  try {
    const review = await administrator.newPage();
    await signInAdmin(review);
    await review.goto("/en/espace/admin/professionnels");
    await review.getByRole("article").filter({ hasText: name }).getByRole("button", { name: "Publish", exact: true }).click();
    await review.getByRole("dialog").getByRole("button", { name: "Confirm and publish" }).click();
    await expect(review.getByText(`“${name}” is now published.`)).toBeVisible();
  } finally {
    await administrator.close();
  }
}

async function chooseGeography(page: Page, region: string, province: string, city: string) {
  const form = page.locator("form").filter({ has: page.getByRole("combobox", { name: "Region" }) });
  await form.getByRole("combobox", { name: "Region" }).selectOption({ label: region });
  await form.getByRole("combobox", { name: "Province / prefecture" }).selectOption({ label: province });
  await form.getByRole("combobox", { name: "City", exact: true }).selectOption({ label: city });
  return form;
}

test("a published Professional shows reviewed public data with correct SEO in FR, AR and EN", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const name = `Dr Launch QA ${suffix}`;
  const slug = `e2e-launch-qa-${suffix}`;
  const accountEmail = `launch-qa-${suffix}@example.test`;
  const origin = siteOrigin();
  const settings = (section: string) => `/en/espace/compte?professional=${slug}&section=${section}`;

  await registerProvider(page, accountEmail);
  const workspace = await createListing(page, "professional", name, slug);

  await page.goto(settings("contacts"));
  async function addContact(type: "Phone" | "Email", value: string, isPublic: boolean) {
    await page.getByRole("button", { name: "Add a contact" }).first().click();
    const form = page.locator("form").filter({ has: page.getByRole("combobox", { name: "Type" }) });
    await form.getByRole("combobox", { name: "Type" }).selectOption({ label: type });
    await form.getByRole("textbox", { name: type }).fill(value);
    await form.getByRole("checkbox", { name: "Show on the public listing" }).setChecked(isPublic);
    await form.getByRole("button", { name: "Add a contact" }).click();
    await expect(page.getByRole("table", { name: "Contacts" }).getByText(value, { exact: true })).toBeVisible();
  }
  await addContact("Phone", publicPhone, true);
  await addContact("Email", privateEmail, false);

  await page.goto(settings("locations"));
  await page.getByRole("button", { name: "Add a location" }).first().click();
  const location = await chooseGeography(page, "Rabat-Salé-Kénitra", "Rabat", "Rabat");
  await location.getByRole("textbox", { name: "Address", exact: true }).fill(address);
  await location.getByRole("button", { name: "Add a location" }).click();
  await expect(page.getByRole("table", { name: "Locations" }).getByText(address, { exact: true })).toBeVisible();

  await page.goto(settings("coverage"));
  await page.getByRole("button", { name: "Add a service area" }).first().click();
  const coverage = page.locator("form").filter({ has: page.getByRole("combobox", { name: "Service area" }) });
  await coverage.getByRole("combobox", { name: "Service area" }).selectOption({ label: "City" });
  await chooseGeography(page, "Casablanca-Settat", "Casablanca", "Casablanca");
  await coverage.getByRole("button", { name: "Add a service area" }).click();
  await expect(page.getByRole("table", { name: "Service areas" }).getByText("Casablanca").first()).toBeVisible();

  await page.goto(workspace);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();

  const visitor = await browser.newContext();
  try {
    const request = visitor.request;
    expect((await request.get(`/fr/professionnel/${slug}`)).status()).toBe(404);
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain(`/professionnel/${slug}`);

    await publishProfessional(browser, name);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const locale of locales) {
      expect(sitemap).toContain(`<loc>${origin}/${locale}/professionnel/${slug}</loc>`);
    }
    expect(sitemap).not.toMatch(/\/(espace|connexion|studio|recherche)\b/);
    const robots = await (await request.get("/robots.txt")).text();
    for (const locale of locales) {
      for (const path of ["espace", "connexion", "studio", "recherche"]) {
        expect(robots).toContain(`Disallow: /${locale}/${path}`);
      }
    }
    expect(robots).toContain(`Sitemap: ${origin}/sitemap.xml`);

    const listing = await visitor.newPage();
    for (const locale of locales) {
      const path = `/${locale}/professionnel/${slug}`;
      const response = await listing.goto(path);
      expect(response?.status()).toBe(200);
      await expect(listing.locator("html")).toHaveAttribute("lang", locale);
      await expect(listing.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(listing.getByRole("heading", { name, level: 1 })).toBeVisible();
      await expect(listing.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
      for (const [hreflang, target] of [["fr-MA", "fr"], ["ar-MA", "ar"], ["en-MA", "en"], ["x-default", "fr"]] as const) {
        await expect(listing.locator(`link[rel="alternate"][hreflang="${hreflang}"]`)).toHaveAttribute(
          "href",
          `${origin}/${target}/professionnel/${slug}`,
        );
      }
      await expect(listing.locator('meta[name="robots"]')).toHaveAttribute("content", /^index, follow/);
      await expect(listing.getByText(address).first()).toBeVisible();
      // Public profiles group the number for reading and dial the E.164 value.
      await expect(listing.locator(`a[href="tel:${publicPhone}"]`).first()).toBeVisible();
      await expect(listing.getByText("+212 6 12 34 56 78").first()).toBeVisible();

      const html = await listing.content();
      for (const secret of [privateEmail, accountEmail]) expect(html).not.toContain(secret);
      const jsonLd = await listing.locator('script[type="application/ld+json"]').allTextContents();
      expect(jsonLd.length).toBeGreaterThan(0);
      for (const block of jsonLd) {
        const data = JSON.stringify(JSON.parse(block));
        expect(data).not.toContain(privateEmail);
        expect(data).toContain(`${origin}${path}`);
      }
    }

    await listing.setViewportSize({ width: 390, height: 844 });
    await listing.goto(`/ar/professionnel/${slug}`);
    await expect(listing.getByRole("region", { name: ar.leadForm.ctaProfessional })).toBeVisible();
    await expect.poll(() => listing.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  } finally {
    await visitor.close();
  }

  for (const path of [workspace, settings("contacts"), `${workspace}/leads`, "/en/connexion"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex, nofollow/);
  }
});

test("the Lead form never sends contact details in the URL before hydration", async ({ browser, page }) => {
  const name = `Dr NoScript QA ${suffix}`;
  const slug = `e2e-noscript-qa-${suffix}`;
  await registerProvider(page, `noscript-${suffix}@example.test`);
  const workspace = await createListing(page, "professional", name, slug);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();
  await publishProfessional(browser, name);

  // Inline streaming scripts still reveal the server-rendered form, but the
  // application bundles never load, so React does not hydrate the form.
  const noScript = await browser.newContext();
  await noScript.route("**/_next/static/chunks/**", (route) => route.abort());
  try {
    const listing = await noScript.newPage();
    await listing.goto(`/en/professionnel/${slug}`);
    const form = listing.getByRole("region", { name: "Contact this professional" });
    await form.getByLabel("Your name").fill("No Script Visitor");
    await form.getByLabel("Email", { exact: true }).fill(`noscript-visitor-${suffix}@example.test`);
    await form.getByLabel("Your message").fill("Please call me back.");
    await form.getByLabel("Your name").press("Enter");
    await listing.waitForLoadState();
    expect(listing.url()).not.toContain("noscript-visitor");
    expect(new URL(listing.url()).search).toBe("");
    await expect(form.getByRole("button", { name: "Send request" })).toBeDisabled();
  } finally {
    await noScript.close();
  }

  await page.goto(`${workspace}/leads`);
  await expect(page.getByText("No Script Visitor")).toHaveCount(0);
});

test("Claims are rejected or approved by an administrator and approval grants ownership", async ({ browser, page }) => {
  test.setTimeout(180_000);
  runLocalConvex(["env", "set", "QA_DEV_MUTATIONS_ENABLED", "true"]);
  try {
    runLocalConvex(["run", "devQaStep9:createStep9PublicDirectoryQaListings"]);
  } finally {
    runLocalConvex(["env", "remove", "QA_DEV_MUTATIONS_ENABLED"]);
  }
  const listingName = "Dr QA Public Step 9";
  const statement = "I am the doctor represented by this listing and can prove my identity.";
  const rejection = "Please submit the claim from your professional email address.";

  await registerProvider(page, `claimant-${suffix}@example.test`);
  async function submitClaim() {
    await page.goto("/en/espace/revendications");
    await page.getByRole("combobox", { name: "Listing type" }).click();
    await page.getByRole("option", { name: "Healthcare professional" }).click();
    await page.getByLabel("Listing name").fill("QA Public Step");
    await page.getByRole("button", { name: "Search listings" }).click();
    await page.getByRole("button", { name: `Claim listing for ${listingName}` }).click();
    await page.getByLabel("I confirm that I am the person represented by this professional listing.").check();
    await page.getByLabel("Explain your request").fill(statement);
    await page.getByRole("button", { name: "Submit claim" }).click();
    await expect(page.getByText("Your claim was submitted for review.")).toBeVisible();
  }
  await submitClaim();

  const administrator = await browser.newContext();
  try {
    const review = await administrator.newPage();
    await signInAdmin(review);
    await review.goto("/en/espace/admin/revendications?type=professional");
    const claim = review.getByRole("article").filter({ hasText: listingName });
    await expect(claim.getByText(statement)).toBeVisible();
    await claim.getByRole("button", { name: "Reject claim" }).click();
    const rejectDialog = review.getByRole("dialog");
    await rejectDialog.getByLabel("Claimant-visible rejection reason").fill(rejection);
    await rejectDialog.getByRole("button", { name: "Reject claim" }).click();
    await expect(review.getByText("Claim rejected.")).toBeVisible();
    // The Claimant is emailed the decision with its reason (S2).
    await expect.poll(() => readLatestEmail(`claimant-${suffix}@example.test`)?.subject ?? "").toContain("Revendication refusée");
    expect(readLatestEmail(`claimant-${suffix}@example.test`)?.text).toContain(rejection);

    await page.reload();
    await expect(page.getByText("Rejected").first()).toBeVisible();
    await expect(page.getByText(rejection)).toBeVisible();
    expect((await page.request.get("/en/espace/professionnel/dr-qa-public-step-9")).status()).not.toBe(500);

    await submitClaim();
    await review.reload();
    const reopened = review.getByRole("article").filter({ hasText: listingName }).filter({ hasText: statement }).first();
    await reopened.getByRole("button", { name: "Approve", exact: true }).click();
    await review.getByRole("dialog", { name: "Confirm approval" }).getByRole("button", { name: "Confirm and grant access" }).click();
    await expect(review.getByText("Claim approved. Owner access was granted.")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("link", { name: "Manage listing" })).toBeVisible();
    await page.goto("/en/espace/professionnel/dr-qa-public-step-9");
    await expect(page.getByRole("heading", { name: listingName }).first()).toBeVisible();

    // Administrative accounts cannot claim or own listings.
    await review.goto("/en/espace/revendications");
    await expect(review).toHaveURL(/\/en\/espace\/admin/);
  } finally {
    await administrator.close();
  }
});

const adminRoutes = [
  "",
  "/activite",
  "/compte",
  "/entreprises",
  "/entreprises/qa-medical-public-step-9",
  "/equipe",
  "/geographie",
  "/leads",
  "/professionnels",
  "/professionnels/dr-qa-public-step-9",
  "/revendications",
  "/taxonomies",
  "/verification",
];

test("non-administrators are denied on every Administrative Workspace route", async ({ browser, page }) => {
  test.setTimeout(180_000);
  await registerProvider(page, `not-admin-${suffix}@example.test`);
  const denied = "You Don’t Have Access to Administration";
  for (const route of adminRoutes) {
    const path = `/en/espace/admin${route}`;
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(500);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("navigation", { name: "Admin navigation" })).toHaveCount(0);
    await expect
      .poll(async () => !new URL(page.url()).pathname.startsWith("/en/espace/admin") ||
        (await page.getByRole("heading", { name: denied }).count()) > 0, { message: path })
      .toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ar/espace/admin/leads");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: ar.workspace.admin.deniedTitle })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);

  const anonymous = await browser.newContext();
  try {
    const visitor = await anonymous.newPage();
    for (const route of ["", "/leads", "/equipe"]) {
      await visitor.goto(`/fr/espace/admin${route}`);
      await expect(visitor).toHaveURL(/\/fr\/connexion/);
    }
  } finally {
    await anonymous.close();
  }

  const administrator = await browser.newContext();
  try {
    const admin = await administrator.newPage();
    await signInAdmin(admin);
    for (const path of ["/en/espace", "/en/espace/onboarding?type=professional"]) {
      await admin.goto(path);
      await expect(admin).toHaveURL(/\/en\/espace\/admin(?:\/|$)/);
    }
  } finally {
    await administrator.close();
  }
});

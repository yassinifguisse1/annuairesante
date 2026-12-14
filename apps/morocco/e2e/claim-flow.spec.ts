import { expect, test, type Browser } from "@playwright/test";

import en from "../messages/en.json";
import { registerProvider, signInAdmin } from "./fixtures";

// Claim flow joins (provider audit S1, S3, S3c): the public profile offers a
// Claim on an unmanaged published listing, the claims workspace opens with
// that listing preselected, and onboarding offers to claim an existing listing
// instead of creating a duplicate.

const manage = en.adminListingManagement;
const flow = en.claimFlow;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** An administrator creates and publishes an unmanaged Professional. */
async function publishUnmanagedProfessional(browser: Browser, name: string, slug: string) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await signInAdmin(page);
    await page.goto("/en/espace/admin/professionnels");
    await page.getByRole("button", { name: manage.create.openProfessional }).click();
    await page.getByLabel(manage.create.name).fill(name);
    await page.getByLabel(manage.create.slug).fill(slug);
    await page.getByRole("button", { name: manage.create.submit }).click();
    const detail = `/en/espace/admin/professionnels/${slug}`;
    await expect(page).toHaveURL(detail);

    const tabs = page.getByRole("navigation", { name: manage.tabs.label });
    await tabs.getByRole("link", { name: manage.tabs.edit }).click();
    await page.getByLabel(en.provider.headline).first().fill("Médecin généraliste à Rabat");
    await page.getByRole("button", { name: en.provider.save, exact: true }).click();
    await tabs.getByRole("link", { name: manage.tabs.overview }).click();
    const status = page.getByRole("region", { name: manage.status.title });
    await status.getByRole("button", { name: manage.status.actions.publish }).click();
    await page.getByRole("dialog").getByRole("button", { name: manage.status.actions.publish }).click();
    await expect(page.getByText(manage.status.done.publish.replace("{name}", name))).toBeVisible();
    expect((await page.request.get(`/en/professionnel/${slug}`)).status()).toBe(200);
  } finally {
    await context.close();
  }
}

test("a provider claims an unmanaged listing from its public profile", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const name = `Dr Claim Cta ${suffix}`;
  const slug = `claim-cta-${suffix}`;
  await publishUnmanagedProfessional(browser, name, slug);

  await registerProvider(page, `claim-cta-${suffix}@example.test`);
  await page.goto(`/en/professionnel/${slug}`);
  const cta = page.getByRole("complementary", { name: flow.profileCtaTitle });
  await expect(cta.getByText(flow.profileCtaProfessional)).toBeVisible();
  await cta.getByRole("link", { name: flow.profileCta }).click();

  await expect(page).toHaveURL(
    new RegExp(`/en/espace/revendications\\?type=professional&slug=${slug}$`),
  );
  // The listing is preselected: the claim form opens directly.
  await expect(page.getByRole("heading", { name, level: 3 })).toBeVisible();
  await page.getByLabel(en.claims.selfAttestation).check();
  await page
    .getByLabel(en.claims.statementLabel)
    .fill("I am the doctor shown on this public listing and can prove my identity.");
  await page.getByRole("button", { name: en.claims.submitClaim }).click();
  await expect(page.getByText(en.claims.submitted)).toBeVisible();

  // The claim now appears in the history with its review status.
  const history = page.getByRole("region", { name: en.claims.myClaims });
  await expect(history.getByText(name)).toBeVisible();
  await expect(history.getByText(en.claims.status.pending_review).first()).toBeVisible();
});

test("onboarding offers to claim an existing published listing instead of a duplicate", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const name = `Dr Existing Listing ${suffix}`;
  const slug = `existing-listing-${suffix}`;
  await publishUnmanagedProfessional(browser, name, slug);

  await registerProvider(page, `claim-onboarding-${suffix}@example.test`);
  await page.goto("/en/espace/onboarding?type=professional");
  // Same name, typed differently: case and courtesy title are ignored.
  await page.getByLabel(en.provider.onboardingProfessionalName).fill(name.replace("Dr ", "").toUpperCase());

  const notice = page.getByTestId("onboarding-existing-listing");
  await expect(notice.getByRole("heading", { name: flow.existsTitle })).toBeVisible();
  await expect(notice.getByText(flow.existsClaimable.replace("{name}", name))).toBeVisible();
  await expect(notice.getByText(en.provider.claimExistingHelp)).toBeVisible();

  await notice.getByRole("link", { name: flow.claimThis.replace("{name}", name) }).click();
  await expect(page).toHaveURL(
    new RegExp(`/en/espace/revendications\\?type=professional&slug=${slug}$`),
  );
  await expect(page.getByRole("heading", { name, level: 3 })).toBeVisible();
  await expect(page.getByRole("button", { name: en.claims.submitClaim })).toBeVisible();
});

test("onboarding normalizes a hand-typed slug and explains why Create is disabled", async ({ page }) => {
  await registerProvider(page, `claim-slug-${suffix}@example.test`);
  await page.goto("/en/espace/onboarding?type=professional");

  const create = page.getByRole("button", { name: en.provider.create });
  await expect(create).toBeDisabled();
  await expect(page.getByText(flow.disabledNeedName)).toBeVisible();

  await page.getByLabel(en.provider.onboardingProfessionalName).fill("أحمد بنعلي");
  await expect(page.getByLabel(en.provider.slug)).toHaveValue("ahmd-bnali");
  await expect(page.getByText(flow.slugFromArabic)).toBeVisible();

  await page.getByLabel(en.provider.slug).fill("Dr Ahmed Benali");
  await expect(page.getByLabel(en.provider.slug)).toHaveValue("dr-ahmed-benali");
  await expect(page.getByText(flow.slugAvailable)).toBeVisible();
  await page.getByRole("button", { name: flow.useSuggestion.replace("{slug}", "ahmd-bnali") }).click();
  await expect(page.getByLabel(en.provider.slug)).toHaveValue("ahmd-bnali");

  await page.getByLabel(en.provider.slug).fill("!!!");
  await expect(create).toBeDisabled();
  await expect(page.getByText(flow.disabledNeedSlug)).toBeVisible();
});

test("a new account picks what it is and only has to give a name", async ({ page }) => {
  const name = `Simple Start ${suffix}`;
  await registerProvider(page, `simple-start-${suffix}@example.test`);

  for (const slug of [`simple-start-${suffix}`, `simple-start-${suffix}-2`]) {
    await page.goto("/en/espace/onboarding");
    await page.getByRole("link", { name: en.provider.professionalCardTitle }).click();
    await expect(page.getByRole("heading", { name: en.provider.createProfessionalTitle })).toBeVisible();
    await page.goBack();
    await page.getByRole("link", { name: en.provider.companyCardTitle }).click();
    await page.getByLabel(en.provider.onboardingCompanyName).fill(name);
    // The second listing has the same name: its link moves to a free one by itself.
    await expect(page.getByText(`/en/entreprise/${slug}`, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: en.provider.create }).click();
    await expect(page).toHaveURL(new RegExp(`/en/espace/entreprise/${slug}\\?created=1$`));
    await expect(page.getByText(en.provider.created)).toBeVisible();
  }
});

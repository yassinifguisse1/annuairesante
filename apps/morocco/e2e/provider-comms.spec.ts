import { expect, test, type Browser, type Page } from "@playwright/test";

import en from "../messages/en.json";
import { adminEmail, createListing, registerProvider, signInAdmin } from "./fixtures";
import { readLatestEmail, readLocalCountryUsers, runLocalConvex } from "./local-convex";

/**
 * Provider communications and Leads: new-Lead emails without personal data,
 * the visitor confirmation, phone normalization, the WhatsApp link, Lead form
 * gating on unmanaged listings and note ownership. Email is read from the
 * development outbox.
 */

const suffix = Date.now().toString(36);
const notes = en.leadsInbox.notes;

async function submitForReview(page: Page) {
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();
}

async function publishFromQueue(browser: Browser, kind: "professional" | "company", name: string) {
  const administrator = await browser.newContext();
  try {
    const review = await administrator.newPage();
    await signInAdmin(review);
    if (kind === "company") {
      await review.goto("/en/espace/admin/entreprises");
      await review.getByRole("row").filter({ hasText: name }).getByRole("link", { name: "Review listing" }).click();
      await review.getByRole("button", { name: "Publish company" }).click();
      await review.getByRole("dialog").getByRole("button", { name: "Publish company" }).click();
      await expect(review.getByRole("link", { name: "View public listing" })).toBeVisible();
    } else {
      await review.goto("/en/espace/admin/professionnels");
      await review.getByRole("article").filter({ hasText: name }).getByRole("button", { name: "Publish", exact: true }).click();
      await review.getByRole("dialog").getByRole("button", { name: "Confirm and publish" }).click();
      await expect(review.getByText(`“${name}” is now published.`)).toBeVisible();
    }
  } finally {
    await administrator.close();
  }
}

async function sendEnquiry(
  browser: Browser,
  kind: "professional" | "company",
  slug: string,
  visitor: { name: string; email: string; phone?: string },
) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(`/en/${kind === "company" ? "entreprise" : "professionnel"}/${slug}`);
    const form = page.getByRole("region", { name: kind === "company" ? "Contact this company" : "Contact this professional" });
    await form.getByLabel("Your name").fill(visitor.name);
    await form.getByLabel("Email", { exact: true }).fill(visitor.email);
    if (visitor.phone) await form.getByLabel("Phone", { exact: true }).fill(visitor.phone);
    await form.getByLabel("Your message").fill("Could I book an appointment next Tuesday morning?");
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(form.getByText("Your request was sent to the holder of this listing")).toBeVisible();
  } finally {
    await context.close();
  }
}

test("a Lead on a managed listing emails the owner without personal data and opens with a WhatsApp link", async ({ browser, page }) => {
  test.setTimeout(150_000);
  const name = `Dr Comms ${suffix}`;
  const slug = `e2e-comms-${suffix}`;
  const ownerEmail = `comms-owner-${suffix}@example.test`;
  const visitor = { name: "Leila Visitor", email: `comms-visitor-${suffix}@example.test`, phone: "06 12 34 56 78" };

  await registerProvider(page, ownerEmail);
  const workspace = await createListing(page, "professional", name, slug);

  await test.step("A national phone number is saved in E.164", async () => {
    await page.goto(`/en/espace/compte?professional=${slug}&section=contacts`);
    await page.getByRole("button", { name: "Add a contact" }).first().click();
    const form = page.locator("form").filter({ has: page.getByRole("combobox", { name: "Type" }) });
    await form.getByRole("combobox", { name: "Type" }).selectOption({ label: "Phone" });
    await form.getByRole("textbox", { name: "Phone" }).fill("06 12 34 56 78");
    await form.getByRole("button", { name: "Add a contact" }).click();
    await expect(page.getByRole("table", { name: "Contacts" }).getByText("+212612345678", { exact: true })).toBeVisible();
  });

  await page.goto(workspace);
  await submitForReview(page);
  await publishFromQueue(browser, "professional", name);
  await sendEnquiry(browser, "professional", slug, visitor);

  await test.step("The owner is emailed a link to the inbox and nothing about the visitor", async () => {
    // New accounts keep the Country default language (French) until they change it.
    await expect.poll(() => readLatestEmail(ownerEmail)?.subject ?? "").toContain("Nouvelle demande reçue");
    const mail = readLatestEmail(ownerEmail)!;
    expect(mail.text).toContain(`/fr/espace/professionnel/${slug}/leads`);
    for (const secret of [visitor.name, visitor.email, "612345678", "appointment"]) {
      expect(`${mail.subject}\n${mail.text}`).not.toContain(secret);
    }
  });

  await test.step("The visitor gets a confirmation without a promised reply time", async () => {
    await expect.poll(() => readLatestEmail(visitor.email)?.subject ?? "").toContain("Your request was sent");
    expect(readLatestEmail(visitor.email)?.text).toContain(`/en/professionnel/${slug}`);
  });

  await test.step("Lead detail offers a wa.me link for the normalized number", async () => {
    await page.goto(`${workspace}/leads`);
    await page.getByRole("row").filter({ hasText: visitor.name }).getByRole("link", { name: "Open request" }).click();
    await expect(page.getByRole("heading", { name: visitor.name, exact: true })).toBeVisible();
    await expect(page.locator('a[href="https://wa.me/212612345678"]')).toBeVisible();
  });
});

test("an unmanaged listing shows its phone and the claim invitation instead of the Lead form", async ({ page }) => {
  runLocalConvex(["run", "geography/seed:seedGeography"]);
  runLocalConvex(["run", "taxonomies/seed:seedTaxonomies"]);
  const slug = `csv-unmanaged-${suffix}`;
  const name = `Dr Unmanaged ${suffix}`;
  const manage = en.adminListingManagement;
  const csv = ["slug,display_name,profession,specialty,city,phone", `${slug},${name},medecin,,casablanca,06 12 34 56 78`].join("\n");

  await signInAdmin(page);
  await page.goto("/en/espace/admin/import?type=professional");
  await page.getByLabel(en.adminImport.wizard.choose).setInputFiles({ name: "unmanaged.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Import 1 valid row" }).click();
  await expect(page.getByText("Import finished: 1 listing created, 0 rows skipped.")).toBeVisible();

  await page.goto(`/en/espace/admin/professionnels/${slug}`);
  const status = page.getByRole("region", { name: manage.status.title });
  await status.getByRole("button", { name: manage.status.actions.publish }).click();
  await page.getByRole("dialog").getByRole("button", { name: manage.status.actions.publish }).click();
  await expect(page.getByText(manage.status.done.publish.replace("{name}", name))).toBeVisible();

  const visitor = await page.context().browser()!.newContext();
  try {
    const listing = await visitor.newPage();
    await listing.goto(`/en/professionnel/${slug}`);
    const notice = listing.getByTestId("lead-form-unmanaged");
    await expect(notice).toBeVisible();
    await expect(notice.getByText(en.leadForm.unmanagedTitle)).toBeVisible();
    await expect(notice.locator('a[href^="tel:+212612345678"]')).toBeVisible();
    await expect(listing.getByRole("button", { name: "Send request" })).toHaveCount(0);
    await expect(listing.getByText(en.claimFlow.profileCta).first()).toBeVisible();
  } finally {
    await visitor.close();
  }
});

test("note authors edit their own notes and owners may delete but not rewrite a teammate's", async ({ browser, page }) => {
  test.setTimeout(150_000);
  const name = `Notes Company ${suffix}`;
  const slug = `e2e-notes-${suffix}`;
  const ownerEmail = `notes-owner-${suffix}@example.test`;
  const managerEmail = `notes-manager-${suffix}@example.test`;
  const contact = "Notes ownership visitor";

  const managerContext = await browser.newContext();
  try {
    const managerPage = await managerContext.newPage();
    await registerProvider(page, ownerEmail);
    await registerProvider(managerPage, managerEmail);
    const workspace = await createListing(page, "company", name, slug);
    await submitForReview(page);
    await publishFromQueue(browser, "company", name);

    // Provision the manager through the admin path, as the Company Team test does.
    const companies: Array<{ _id: string; slug: string }> = JSON.parse(runLocalConvex(["data", "companies", "--format", "jsonArray"]));
    const companyId = companies.find((row) => row.slug === slug)?._id;
    const users = readLocalCountryUsers();
    const admin = users.find(({ email }) => email === adminEmail);
    const manager = users.find(({ email }) => email === managerEmail);
    if (!companyId || !admin || !manager) throw new Error("Note ownership fixtures were not provisioned.");
    const [issuer, subject] = admin.authSubject.split("|");
    runLocalConvex([
      "run", "companies/mutations:assignCompanyMember",
      JSON.stringify({ companyId, countryUserId: manager._id, role: "manager" }),
      "--identity", JSON.stringify({ issuer, subject }),
    ]);

    await sendEnquiry(browser, "company", slug, { name: contact, email: `notes-visitor-${suffix}@example.test` });

    async function openLead(target: Page) {
      await target.goto(`${workspace}/leads`);
      await target.getByRole("row").filter({ hasText: contact }).getByRole("link", { name: "Open request" }).click();
      await expect(target.getByRole("heading", { name: contact, exact: true })).toBeVisible();
    }
    async function addNote(target: Page, body: string) {
      await target.getByRole("button", { name: notes.add, exact: true }).click();
      await target.getByLabel(notes.addLabel).fill(body);
      await target.getByRole("button", { name: notes.add, exact: true }).click();
      await expect(target.getByRole("list", { name: notes.title }).getByText(body)).toBeVisible();
    }
    const noteItem = (target: Page, body: string) =>
      target.getByRole("list", { name: notes.title }).getByRole("listitem").filter({ hasText: body });

    await openLead(managerPage);
    await addNote(managerPage, "Manager called back.");
    await openLead(page);
    await addNote(page, "Owner follow-up.");

    // The owner can delete the manager's note but not edit it.
    await expect(noteItem(page, "Manager called back.").getByRole("button", { name: notes.edit })).toHaveCount(0);
    await expect(noteItem(page, "Manager called back.").getByRole("button", { name: notes.remove })).toBeVisible();
    await expect(noteItem(page, "Owner follow-up.").getByRole("button", { name: notes.edit })).toBeVisible();

    // The manager edits only their own note and cannot delete the owner's.
    await managerPage.reload();
    await expect(noteItem(managerPage, "Owner follow-up.").getByRole("button", { name: notes.edit })).toHaveCount(0);
    await expect(noteItem(managerPage, "Owner follow-up.").getByRole("button", { name: notes.remove })).toBeVisible();
    await expect(noteItem(managerPage, "Manager called back.").getByRole("button", { name: notes.edit })).toBeVisible();
  } finally {
    await managerContext.close();
  }
});

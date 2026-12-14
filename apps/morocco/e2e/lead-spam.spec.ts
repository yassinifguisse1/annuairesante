import { expect, type Page, test } from "@playwright/test";

import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";

const inbox = en.leadsInbox;
const adminSpam = en.adminLeads.spam;

async function adminSpamCount(admin: Page) {
  await admin.goto("/en/espace/admin/leads");
  const tile = admin.getByRole("region", { name: adminSpam.title }).locator("dl > div").filter({ hasText: adminSpam.marked });
  await expect(tile.locator("dd").first()).toHaveText(/^\d+\+?$/);
  return Number.parseInt((await tile.locator("dd").first().innerText()).replace(/\D/g, ""), 10);
}

test("a Provider marks a Lead as spam: it leaves the default inbox and only the admin count changes", async ({ browser, page }) => {
  test.setTimeout(150_000);
  const name = "Spam moderation listing";
  const slug = "e2e-spam-professional";
  const contact = "Spam enquiry visitor";

  await registerProvider(page, `${slug}@example.test`);
  const workspace = await createListing(page, "professional", name, slug);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();

  const administrator = await browser.newContext();
  try {
    const admin = await administrator.newPage();
    await signInAdmin(admin);
    await admin.goto("/en/espace/admin/professionnels");
    await admin.getByRole("article").filter({ hasText: name }).getByRole("button", { name: "Publish", exact: true }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Confirm and publish" }).click();
    await expect(admin.getByText(`“${name}” is now published.`)).toBeVisible();

    const visitor = await browser.newContext();
    try {
      const listing = await visitor.newPage();
      await listing.goto(`/en/professionnel/${slug}`);
      const request = listing.getByRole("region", { name: "Contact this professional" });
      await request.getByLabel("Your name").fill(contact);
      await request.getByLabel("Email", { exact: true }).fill("spam-visitor@example.test");
      await request.getByLabel("Your message").fill("Cheap offers at https://a.example and https://b.example");
      await request.getByRole("button", { name: "Send request" }).click();
      await expect(request.getByText("Your request was sent to the holder of this listing")).toBeVisible();
    } finally {
      await visitor.close();
    }

    const before = await adminSpamCount(admin);
    await expect(admin.getByText(contact)).toHaveCount(0);

    await page.goto(`${workspace}/leads`);
    const row = page.getByRole("row").filter({ hasText: contact });
    await expect(row.getByText(inbox.spam.states.suspected, { exact: true })).toBeVisible();
    await row.getByRole("link", { name: inbox.openRequest }).click();

    const review = page.getByRole("region", { name: inbox.spam.title });
    await expect(review.getByText(inbox.spam.signals.links)).toBeVisible();
    await review.getByLabel(inbox.spam.reason).fill("Advertising links");
    await review.getByRole("button", { name: inbox.spam.markSpam }).click();
    await expect(review.getByText(inbox.spam.markedSpam)).toBeVisible();
    await expect(review.getByRole("list", { name: inbox.spam.historyLabel }).getByText("Advertising links")).toBeVisible();

    await page.goto(`${workspace}/leads`);
    await expect(page.getByRole("heading", { name: inbox.heading })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: contact })).toHaveCount(0);
    await page.getByRole("navigation", { name: inbox.filterLabel }).getByRole("link", { name: new RegExp(`^${inbox.spam.filter}`) }).click();
    await expect(page.getByRole("row").filter({ hasText: contact }).getByText(inbox.spam.states.spam, { exact: true })).toBeVisible();

    await expect.poll(() => adminSpamCount(admin)).toBe(before + 1);
    await expect(admin.getByText(contact)).toHaveCount(0);
  } finally {
    await administrator.close();
  }
});

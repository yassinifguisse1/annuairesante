import { expect, test } from "@playwright/test";

import { leadCalendarDate } from "../lib/lead-calendar";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";

for (const kind of ["professional", "company"] as const) {
  test(`tracks private notes and follow-ups for a ${kind} enquiry`, async ({ browser, page }) => {
    test.setTimeout(120_000);

    const name = `CRM ${kind} browser test`;
    const slug = `e2e-crm-${kind}`;
    const contact = `Enquiry for ${kind}`;
    const company = kind === "company";
    const publicPath = `/en/${company ? "entreprise" : "professionnel"}/${slug}`;
    const queue = `/en/espace/admin/${company ? "entreprises" : "professionnels"}`;
    const futureDate = leadCalendarDate(Date.now() + 2 * 86_400_000);
    const pastDate = leadCalendarDate(Date.now() - 2 * 86_400_000);

    await registerProvider(page, `${slug}@example.test`);
    const workspace = await createListing(page, kind, name, slug);
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();

    const administrator = await browser.newContext();
    try {
      const review = await administrator.newPage();
      await signInAdmin(review);
      await review.goto(queue);
      if (company) {
        await review.getByRole("row").filter({ hasText: name }).getByRole("link", { name: "Review listing" }).click();
        await review.getByRole("button", { name: "Publish company" }).click();
        await review.getByRole("dialog").getByRole("button", { name: "Publish company" }).click();
        await expect(review.getByRole("link", { name: "View public listing" })).toBeVisible();
      } else {
        await review.getByRole("article").filter({ hasText: name }).getByRole("button", { name: "Publish", exact: true }).click();
        await review.getByRole("dialog").getByRole("button", { name: "Confirm and publish" }).click();
        await expect(review.getByText(`“${name}” is now published.`)).toBeVisible();
      }
    } finally {
      await administrator.close();
    }

    const visitor = await browser.newContext();
    try {
      const listing = await visitor.newPage();
      await listing.goto(publicPath);
      const request = listing.getByRole("region", { name: company ? "Contact this company" : "Contact this professional" });
      await request.getByLabel("Your name").fill(contact);
      await request.getByLabel("Email", { exact: true }).fill(`contact-${kind}@example.test`);
      await request.getByLabel("Your message").fill("Could you share your opening hours?");
      await request.getByRole("button", { name: "Send request" }).click();
      await expect(request.getByText("Your request has been sent.")).toBeVisible();
    } finally {
      await visitor.close();
    }

    await page.goto(`${workspace}/leads`);
    const inboxRow = page.getByRole("row").filter({ hasText: contact });
    await inboxRow.getByRole("link", { name: "Open request" }).click();
    await expect(page.getByRole("heading", { name: contact })).toBeVisible();
    const detail = page.url();
    const timeline = page.getByRole("list", { name: "Activity timeline" });
    await expect(timeline.getByText("Enquiry received")).toBeVisible();

    await page.getByRole("combobox", { name: /Lead status/ }).click();
    await page.getByRole("option", { name: "Contacted", exact: true }).click();
    await expect(timeline.getByText("Changed from New to Contacted.")).toBeAttached();

    await page.getByRole("button", { name: "Add note", exact: true }).click();
    await page.getByLabel("New note").fill("Opening hours confirmed by phone.");
    await page.getByRole("button", { name: "Add note", exact: true }).click();
    await expect(page.getByText("Opening hours confirmed by phone.")).toBeVisible();
    await expect(timeline.getByText("Note added", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Edit note").fill("Opening hours confirmed by email.");
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    const notes = page.getByRole("list", { name: "Private notes" });
    await expect(notes.getByText("Opening hours confirmed by email.")).toBeVisible();
    await expect(notes.locator("time[datetime]")).toHaveCount(2);
    await expect(timeline.getByText("Note edited", { exact: true })).toBeVisible();

    async function schedule(title: string) {
      await page.getByRole("button", { name: "Schedule follow-up", exact: true }).click();
      await page.getByLabel("Title", { exact: true }).fill(title);
      await page.getByLabel("Description (optional)").fill("Confirm the opening hours with the contact.");
      await page.getByLabel("Due date and time (Morocco time)").fill(`${futureDate}T11:00`);
      await page.getByRole("button", { name: "Schedule follow-up", exact: true }).click();
      const followUp = page.getByRole("list", { name: "Open follow-ups" }).getByRole("listitem").filter({ hasText: title });
      await expect(followUp.getByText("Upcoming", { exact: true })).toBeVisible();
      return followUp;
    }

    const followUp = await schedule("Send opening hours");
    await expect(timeline.getByText("Follow-up scheduled", { exact: true })).toBeVisible();
    await followUp.getByRole("button", { name: "Edit or reschedule" }).click();
    await page.getByLabel("Due date and time (Morocco time)").fill(`${pastDate}T11:00`);
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await expect(followUp.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(timeline.getByText("Follow-up rescheduled", { exact: true })).toBeVisible();

    await page.goto(`${workspace}/leads`);
    await expect(inboxRow.getByText("Overdue", { exact: true }).filter({ visible: true })).toHaveCount(1);
    await page.getByRole("link", { name: "Pipeline", exact: true }).click();
    const pipeline = page.getByRole("region", { name: "Lead pipeline" });
    const contacted = pipeline.getByRole("region", { name: "Contacted", exact: true });
    await expect(contacted.getByText("Send opening hours", { exact: true })).toBeVisible();
    await page.goto(workspace);
    await expect(page.getByRole("link", { name: new RegExp(`${contact}.*Send opening hours.*Overdue`) })).toHaveCount(1);

    await page.goto(detail);
    await followUp.getByRole("button", { name: "Mark complete" }).click();
    await expect(timeline.getByText("Follow-up completed", { exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "Completed follow-ups" }).getByText("Send opening hours")).toBeVisible();

    const cancelled = await schedule("Second call");
    await cancelled.getByRole("button", { name: "Cancel follow-up" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel follow-up" }).click();
    await expect(cancelled).toHaveCount(0);
    await expect(timeline.getByText("Follow-up cancelled", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
    await expect(timeline.getByText("Note deleted", { exact: true })).toBeVisible();
    await page.reload();
    await expect(timeline.getByText("Note deleted", { exact: true })).toBeVisible();
    await expect(page.getByText("No notes yet.")).toBeVisible();
    await page.goto(workspace);
    await expect(page.getByText("No open follow-ups.")).toBeVisible();

    const outsider = await browser.newPage();
    try {
      await signInAdmin(outsider);
      await outsider.goto(detail);
      await expect(outsider.getByRole("heading", { name: "Access denied" })).toBeVisible();
      await expect(outsider.getByRole("list", { name: "Activity timeline" })).toHaveCount(0);

      await outsider.goto("/en/espace/admin/leads");
      await expect(outsider.getByRole("heading", { name: "Lead Oversight", exact: true })).toBeVisible();
      const oversightRow = outsider.getByRole("row").filter({ hasText: name });
      await expect(oversightRow).toContainText("Contacted");
      await oversightRow.getByRole("button", { name: "View oversight details" }).click();
      const oversightDetail = outsider.getByRole("dialog", { name: "Enquiry details" });
      await expect(oversightDetail.getByText("Provider activity", { exact: true })).toBeVisible();
      for (const privateText of [contact, `contact-${kind}@example.test`, "Could you share your opening hours?", "Opening hours confirmed by email.", "Confirm the opening hours with the contact."]) {
        await expect(outsider.getByText(privateText, { exact: true })).toHaveCount(0);
      }
      if (company) {
        const labels = en.adminLeads;
        await oversightDetail.getByRole("button", { name: labels.close, exact: true }).click();
        await outsider.getByRole("combobox", { name: labels.providerType }).selectOption("company");
        const providerSearch = outsider.getByRole("searchbox", { name: labels.provider, exact: true });
        await providerSearch.fill(name);
        await outsider.getByRole("button", { name: labels.apply, exact: true }).click();
        await expect(providerSearch).toHaveAttribute("aria-invalid", "true");
        await outsider.getByRole("list", { name: labels.provider, exact: true }).getByRole("button", { name: new RegExp(name) }).click();
        await outsider.getByRole("button", { name: labels.apply, exact: true }).click();
        await expect(outsider.getByRole("row").filter({ hasText: "CRM professional browser test" })).toHaveCount(0);
        await expect(oversightRow).toBeVisible();
        await outsider.setViewportSize({ width: 390, height: 844 });
        await outsider.goto("/ar/espace/admin/leads");
        await expect(outsider.locator("html")).toHaveAttribute("dir", "rtl");
        await expect(outsider.getByRole("heading", { name: ar.adminLeads.title, exact: true })).toBeVisible();
        await expect(outsider.getByText(name, { exact: true }).filter({ visible: true })).toBeVisible();
        await expect.poll(() => outsider.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
      }
    } finally {
      await outsider.close();
    }
  });
}

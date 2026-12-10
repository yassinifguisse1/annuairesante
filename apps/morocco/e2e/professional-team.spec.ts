import { expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { createListing, registerProvider, signInWithEmailCode } from "./fixtures";
import { assertAnonymousLoopbackConvex, readLatestEmail } from "./local-convex";

const slug = "e2e-professional-team";
const listing = "Dr Team Browser Test";
const ownerEmail = "professional-team-owner@example.test";
const secretaryEmail = "professional-team-secretary@example.test";
const team = en.provider.companyTeam;
const invitation = en.professionalInvitation;

function fill(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, value), template);
}

test("a Professional Owner invites a manager who accepts, then removes them", async ({ browser, page }) => {
  test.setTimeout(150_000);
  assertAnonymousLoopbackConvex();
  const secretaryContext = await browser.newContext();
  try {
    const secretary = await secretaryContext.newPage();
    const roster = `/en/espace/professionnel/${slug}/members`;

    await test.step("The Owner invites a manager from the Professional team page", async () => {
      await registerProvider(page, ownerEmail);
      await createListing(page, "professional", listing, slug);
      await page.getByRole("link", { name: team.title, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${roster}$`));
      await expect(page.getByRole("listitem").filter({ hasText: ownerEmail })).toBeVisible();

      await page.getByRole("button", { name: invitation.invite, exact: true }).click();
      await page.getByLabel(en.companyInvitation.email, { exact: true }).fill(secretaryEmail);
      await page.getByRole("button", { name: en.companyInvitation.sendInvitation, exact: true }).click();
      await expect(page.getByText(en.companyInvitation.sent)).toBeVisible();
      await expect(page.getByText(secretaryEmail)).toBeVisible();

      // The last Owner cannot leave.
      await page.getByRole("button", { name: fill(team.leaveListing, { listing }) }).click();
      const leave = page.getByRole("dialog", { name: fill(team.leaveTitle, { listing }) });
      await leave.getByRole("button", { name: team.leaveConfirm, exact: true }).click();
      await expect(leave.getByRole("alert")).toHaveText(team.lastOwner);
      await leave.getByRole("button", { name: team.cancel, exact: true }).click();
    });

    await test.step("The invited manager signs in with the invited address and accepts", async () => {
      await expect.poll(() => readLatestEmail(secretaryEmail)?.text ?? "").toContain("/invitation#professional-");
      const link = readLatestEmail(secretaryEmail)?.text.match(/https?:\/\/\S+\/invitation#professional-[a-f0-9]{64}/)?.[0];
      if (!link) throw new Error("The Professional Invitation link was not delivered.");
      const { pathname, hash } = new URL(link);
      // The secret travels only in the fragment, never in the path or the query.
      expect(pathname).toBe("/en/invitation");

      await signInWithEmailCode(secretary, secretaryEmail);
      await expect(secretary).toHaveURL(/\/en\/espace/);
      await secretary.goto(`${pathname}${hash}`);
      await expect(secretary.getByRole("heading", { name: invitation.acceptTitle })).toBeVisible();
      await expect(secretary.getByText(fill(invitation.invitedAs, { professional: listing, role: en.provider.role.manager }))).toBeVisible();
      await secretary.getByRole("button", { name: en.companyInvitation.accept, exact: true }).click();
      await expect(secretary.getByText(invitation.joined)).toBeVisible();
      await secretary.getByRole("link", { name: en.companyInvitation.openWorkspace }).click();
      await expect(secretary).toHaveURL(new RegExp(`/en/espace/professionnel/${slug}(?:\\?|$)`));

      // A manager sees a read-only roster without member emails.
      await secretary.goto(roster);
      await expect(secretary.getByRole("list", { name: team.title })).toBeVisible();
      await expect(secretary.getByText(team.readOnly)).toBeVisible();
      await expect(secretary.getByText(ownerEmail)).toHaveCount(0);
      await expect(secretary.getByRole("button", { name: invitation.invite })).toHaveCount(0);
    });

    await test.step("The Owner sees the manager's email and removes them after confirming", async () => {
      await page.reload();
      const row = page.getByRole("listitem").filter({ hasText: secretaryEmail });
      await expect(row).toBeVisible();
      await expect(page.getByText(en.companyInvitation.pending)).toHaveCount(0);
      await row.getByRole("button", { name: new RegExp(`^${team.remove} `) }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: team.removeConfirm, exact: true }).click();
      await expect(page.getByRole("listitem").filter({ hasText: secretaryEmail })).toHaveCount(0);

      await secretary.goto(roster);
      await expect(secretary.getByRole("heading", { name: team.accessDeniedTitle })).toBeVisible();
    });
  } finally {
    await secretaryContext.close();
  }
});

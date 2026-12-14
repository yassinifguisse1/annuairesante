import { expect, test } from "@playwright/test";

import en from "../messages/en.json";
import { createListing, registerProvider, signInWithEmailCode } from "./fixtures";
import { assertAnonymousLoopbackConvex, readLatestEmail, readLatestEmailCode } from "./local-convex";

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

      // The sole Owner cannot leave and sees an explicit note instead of a dead-end Leave action.
      await expect(page.getByRole("button", { name: fill(team.leaveListing, { listing }) })).toHaveCount(0);
      await expect(page.getByText(en.provider.professionalTeam.soleOwnerCannotLeave)).toBeVisible();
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

    await test.step("The Owner updates the member's role and permissions, then removes them", async () => {
      await page.reload();
      const row = page.getByRole("listitem").filter({ hasText: secretaryEmail });
      await expect(row).toBeVisible();
      await expect(page.getByText(en.companyInvitation.pending)).toHaveCount(0);

      // Update role to Secretary / Assistant and customize a permission.
      await row.getByLabel(team.role, { exact: true }).selectOption("secretary");
      await row.getByRole("button", { name: /Customize permissions/ }).click();
      await row.getByLabel(en.provider.permissions.items.listingEdit.label).check();
      await row.getByRole("button", { name: team.save, exact: true }).click();
      await expect(row.getByText(team.saved)).toBeVisible();
      await expect(row.getByText(en.provider.permissions.customBadge, { exact: true })).toBeVisible();

      await row.getByRole("button", { name: new RegExp(`^${team.remove} `) }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: team.removeConfirm, exact: true }).click();
      await expect(page.getByRole("listitem").filter({ hasText: secretaryEmail })).toHaveCount(0);

      await secretary.goto(roster);
      await expect(secretary.getByRole("heading", { name: team.accessDeniedTitle })).toBeVisible();
    });

    await test.step("The Owner creates a one-time invite link with custom role and permissions", async () => {
      const editorEmail = "professional-team-editor@example.test";
      await page.getByRole("button", { name: invitation.invite, exact: true }).click();
      const inviteForm = page.getByRole("form", { name: invitation.inviteTitle });
      await inviteForm.getByLabel(en.companyInvitation.email, { exact: true }).fill(editorEmail);
      await inviteForm.getByLabel(invitation.role, { exact: true }).selectOption("editor");
      await inviteForm.getByRole("button", { name: en.companyInvitation.createInviteLink, exact: true }).click();

      const linkInput = page.getByLabel(en.companyInvitation.invitationLink, { exact: true });
      await expect(linkInput).toBeVisible();
      const inviteUrl = await linkInput.inputValue();
      expect(inviteUrl).toMatch(/\/en\/invitation#professional-[a-f0-9]{64}$/);
      const { pathname, hash } = new URL(inviteUrl);

      const editorContext = await browser.newContext();
      try {
        const editor = await editorContext.newPage();
        // Open the invitation link while signed out and sign in directly on /invitation.
        await editor.goto(`${pathname}${hash}`);
        await expect(editor.getByRole("heading", { name: invitation.acceptTitle })).toBeVisible();
        await expect(editor.getByRole("button", { name: en.companyInvitation.sendCode, exact: true })).toBeVisible();
        await editor.getByLabel(en.companyInvitation.email, { exact: true }).fill(editorEmail);
        const before = readLatestEmail(editorEmail)?.text;
        await editor.getByRole("button", { name: en.companyInvitation.sendCode, exact: true }).click();
        await expect.poll(() => readLatestEmail(editorEmail)?.text !== before).toBe(true);
        await editor.getByLabel(en.companyInvitation.code, { exact: true }).fill(readLatestEmailCode(editorEmail));
        await editor.getByRole("button", { name: en.companyInvitation.verifyCode, exact: true }).click();
        await expect(editor.getByText(fill(invitation.invitedAs, {
          professional: listing,
          role: en.provider.role.editor,
        }))).toBeVisible();
        await expect(editor.getByText(en.provider.permissions.items.listingEdit.label)).toBeVisible();
        await editor.getByRole("button", { name: en.companyInvitation.accept, exact: true }).click();
        await expect(editor.getByText(invitation.joined)).toBeVisible();
        await editor.getByRole("link", { name: en.companyInvitation.openWorkspace }).click();
        await expect(editor).toHaveURL(new RegExp(`/en/espace/professionnel/${slug}(?:\\?|$)`));
        // Editor has listing.edit + listing.submit, not leads.manage or team.view.
        await expect(editor.getByRole("link", { name: en.provider.nav.leads, exact: true })).toHaveCount(0);
        await expect(editor.getByRole("link", { name: team.title, exact: true })).toHaveCount(0);
      } finally {
        await editorContext.close();
      }
    });
  } finally {
    await secretaryContext.close();
  }
});

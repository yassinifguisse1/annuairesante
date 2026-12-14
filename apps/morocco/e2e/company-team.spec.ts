import { devices, expect, test, type Page } from "@playwright/test";

import { leadCalendarDate } from "../lib/lead-calendar";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { adminEmail, createListing, registerProvider, signInAdmin } from "./fixtures";
import { assertAnonymousLoopbackConvex, readLocalCountryUsers, runLocalConvex } from "./local-convex";

const slug = "e2e-company-team";
const company = "Collaborative Company browser test";
const owner = { name: "Nadia Browser Owner", email: "team-owner@example.test" };
const manager = { name: "Karim Browser Manager", email: "team-manager@example.test" };
const sales = { name: "مريم Browser Sales", email: "team-sales@example.test" };
const assignedContact = "Enquiry allocated to Sales";
const otherContact = "Separate unallocated enquiry";
const privateNote = "Asked for morning availability.";
const followUp = "Confirm morning availability";

async function registerTeamAccount(page: Page, account: { name: string; email: string }) {
  await registerProvider(page, account.email);
  await page.getByLabel("Display Name").fill(account.name);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
}

function provisionTeam() {
  const companies: Array<{ _id: string; slug: string }> = JSON.parse(
    runLocalConvex(["data", "companies", "--format", "jsonArray"]),
  );
  const companyId = companies.find((listing) => listing.slug === slug)?._id;
  const users = readLocalCountryUsers();
  const admin = users.find(({ email }) => email === adminEmail);
  if (!companyId || !admin) throw new Error("Company Team test fixtures were not provisioned.");

  const [issuer, subject] = admin.authSubject.split("|");
  const identity = JSON.stringify({ issuer, subject });
  // Use the existing admin provisioning path on the isolated fixture deployment.
  for (const [account, role] of [[manager, "manager"], [sales, "sales"]] as const) {
    const countryUserId = users.find(({ email }) => email === account.email)?._id;
    if (!countryUserId) throw new Error(`Missing synthetic ${role} account.`);
    runLocalConvex([
      "run", "companies/mutations:assignCompanyMember",
      JSON.stringify({ companyId, countryUserId, role }), "--identity", identity,
    ]);
  }
}

async function submitEnquiry(page: Page, contact: string, number: number) {
  await page.goto(`/en/entreprise/${slug}`);
  const form = page.getByRole("region", { name: "Contact this company" });
  await form.getByLabel("Your name").fill(contact);
  await form.getByLabel("Email", { exact: true }).fill(`visitor-${number}@example.test`);
  await form.getByLabel("Your message").fill("Do you accept new patients in the morning?");
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByText("Your request was sent to the holder of this listing")).toBeVisible();
}

async function setAssignee(page: Page, label: string) {
  await page.getByLabel("Assignee", { exact: true }).selectOption({ label });
  await page.getByRole("button", { name: "Save assignment" }).click();
  await expect(page.getByText("Assignment saved.")).toBeVisible();
}

test("Company membership governs live lead assignment and mobile CRM access", async ({ browser, page }) => {
  test.setTimeout(180_000);
  assertAnonymousLoopbackConvex();

  const managerContext = await browser.newContext();
  const salesContext = await browser.newContext(devices["Pixel 7"]);
  const adminContext = await browser.newContext();
  const visitorContext = await browser.newContext();
  try {
    const managerPage = await managerContext.newPage();
    const salesPage = await salesContext.newPage();
    const adminPage = await adminContext.newPage();
    const visitorPage = await visitorContext.newPage();
    await test.step("Publish the Company and provision independent team members", async () => {
      await registerTeamAccount(page, owner);
      await registerTeamAccount(managerPage, manager);
      await registerTeamAccount(salesPage, sales);
      await createListing(page, "company", company, slug);
      await page.getByRole("button", { name: "Submit for review" }).click();
      await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();
      await signInAdmin(adminPage);
      await adminPage.goto("/en/espace/admin/entreprises");
      await adminPage.getByRole("row").filter({ hasText: company }).getByRole("link", { name: "Review listing" }).click();
      await adminPage.getByRole("button", { name: "Publish company" }).click();
      await adminPage.getByRole("dialog").getByRole("button", { name: "Publish company" }).click();
      await expect(adminPage.getByRole("link", { name: "View public listing" })).toBeVisible();
      provisionTeam();
      await submitEnquiry(visitorPage, assignedContact, 1);
      await submitEnquiry(visitorPage, otherContact, 2);
    });

    const workspace = `/en/espace/entreprise/${slug}`;
    const roster = `${workspace}/members`;
    const inbox = `${workspace}/leads`;
    await test.step("An Owner manages the roster while a Manager has read-only access", async () => {
      await page.getByRole("link", { name: "Team", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${roster}$`));
      await page.getByRole("button", { name: en.companyInvitation.invite, exact: true }).click();
      // The development outbox makes delivery available; Staff is no longer an invitation role.
      const inviteForm = page.getByRole("form", { name: en.companyInvitation.inviteTitle });
      const inviteRole = inviteForm.getByLabel(en.companyInvitation.role, { exact: true });
      await expect(inviteRole).toBeVisible();
      await expect(inviteRole.locator("option")).toHaveText([en.provider.role.sales, en.provider.role.manager]);
      // Selecting a role updates the granular permission checkboxes automatically.
      await expect(inviteForm.getByRole("checkbox", { name: en.provider.permissions.items.leadsAssigned.label, exact: true })).toBeChecked();
      await expect(inviteForm.getByRole("checkbox", { name: en.provider.permissions.items.listingEdit.label, exact: true })).not.toBeChecked();
      await inviteRole.selectOption("manager");
      await expect(inviteForm.getByRole("checkbox", { name: en.provider.permissions.items.listingEdit.label, exact: true })).toBeChecked();
      await expect(inviteForm.getByRole("checkbox", { name: en.provider.permissions.items.leadsManage.label, exact: true })).toBeChecked();
      await page.getByRole("button", { name: en.companyInvitation.invite, exact: true }).click();
      // Owners see member emails; Managers do not.
      await expect(page.getByRole("listitem", { name: sales.name }).getByText(sales.email)).toBeVisible();
      const ownerRow = page.getByRole("listitem", { name: owner.name });
      await expect(ownerRow.getByLabel("Role", { exact: true })).toHaveValue("owner");
      await ownerRow.getByLabel("Status", { exact: true }).selectOption("suspended");
      await ownerRow.getByRole("button", { name: "Save changes" }).click();
      await expect(ownerRow.getByRole("alert")).toHaveText(en.provider.companyTeam.lastOwner);

      await managerPage.goto(roster.replace("/en/", "/fr/"));
      await expect(managerPage.getByRole("list", { name: fr.provider.companyTeam.title })).toBeVisible();
      await expect(managerPage.getByRole("listitem", { name: sales.name })).toBeVisible();
      await expect(managerPage.getByRole("button", { name: fr.provider.companyTeam.save })).toHaveCount(0);
      await expect(managerPage.getByRole("button", { name: fr.companyInvitation.invite })).toHaveCount(0);
      await expect(managerPage.getByText(sales.email)).toHaveCount(0);

      await visitorPage.goto(`/ar/invitation#${"a".repeat(64)}`);
      await expect(visitorPage.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(visitorPage.getByRole("heading", { name: ar.companyInvitation.acceptTitle })).toBeVisible();
      await expect(visitorPage.getByRole("button", { name: ar.companyInvitation.sendCode })).toBeVisible();
    });

    const lead = await test.step("Assignment appears in Detail, Inbox and Pipeline and filters persist", async () => {
      await page.goto(inbox);
      const assignedRow = page.getByRole("row").filter({ hasText: assignedContact });
      const unassignedRow = page.getByRole("row").filter({ hasText: otherContact });
      await expect(unassignedRow).toBeVisible();
      await assignedRow.getByRole("link", { name: "Open request" }).click();
      await expect(page.getByRole("heading", { name: assignedContact, exact: true })).toBeVisible();
      const detail = page.url();
      await setAssignee(page, `${sales.name} · Sales`);
      await page.reload();
      await expect(page.getByLabel("Assignee", { exact: true }).locator("option:checked")).toHaveText(`${sales.name} · Sales`);
      const assignmentEvent = page.getByRole("list", { name: "Activity timeline" }).getByRole("listitem")
        .filter({ has: page.getByText("Lead assigned", { exact: true }) });
      await expect(assignmentEvent.getByText(sales.name, { exact: true })).toBeVisible();

      await page.goto(inbox);
      await expect(assignedRow.getByText(sales.name, { exact: true }).filter({ visible: true })).toHaveCount(1);
      const filter = page.getByLabel("Assignment filter");
      await filter.selectOption("unassigned");
      await expect(unassignedRow).toBeVisible();
      await expect(assignedRow).toHaveCount(0);
      const search = page.getByRole("searchbox", { name: en.leadsInbox.searchLabel });
      await search.fill("Sales");
      await expect(page.getByText(en.leadsInbox.emptySearchTitle, { exact: true })).toBeVisible();
      await search.fill(otherContact);
      await expect(unassignedRow).toBeVisible();
      await page.reload();
      await expect(filter).toHaveValue("unassigned");
      await expect(unassignedRow).toBeVisible();
      await expect(assignedRow).toHaveCount(0);
      await filter.selectOption("mine");
      await expect(page).toHaveURL(/scope=mine/);
      await expect(page.getByText(en.leadsInbox.emptyTitle, { exact: true })).toBeVisible();
      await expect(unassignedRow).toHaveCount(0);
      await expect(assignedRow).toHaveCount(0);
      await filter.selectOption("all");
      await page.getByRole("link", { name: "Pipeline", exact: true }).click();
      await expect(page.getByRole("region", { name: "Lead pipeline" }).getByRole("listitem")
        .filter({ hasText: assignedContact }).getByText(sales.name, { exact: true })).toBeVisible();
      return detail;
    });

    await test.step("Sales can use their assigned CRM on an Arabic touch viewport", async () => {
      await salesPage.goto("/ar/espace");
      await expect(salesPage).toHaveURL(new RegExp(`${inbox.replace("/en/", "/ar/")}$`));
      await expect(salesPage.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(salesPage.getByText(ar.leadsInbox.scope.mine, { exact: true })).toBeVisible();
      await expect(salesPage.getByText(assignedContact, { exact: true })).toBeVisible();
      await expect(salesPage.getByText(otherContact, { exact: true })).toHaveCount(0);
      await salesPage.getByRole("link", { name: ar.leadsInbox.viewPipeline, exact: true }).tap();
      const pipeline = salesPage.getByRole("region", { name: ar.leadsInbox.pipelineLabel });
      await expect(pipeline.getByText(assignedContact, { exact: true })).toBeVisible();
      await expect(pipeline.getByText(sales.name, { exact: true })).toBeVisible();
      await expect.poll(() => salesPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

      await salesPage.goto(lead);
      await expect(salesPage.getByRole("heading", { name: assignedContact, exact: true })).toBeVisible();
      await expect(salesPage.getByRole("button", { name: "Save assignment" })).toHaveCount(0);
      await salesPage.getByRole("combobox", { name: /Lead status/ }).tap();
      await salesPage.getByRole("option", { name: "Contacted", exact: true }).tap();
      const timeline = salesPage.getByRole("list", { name: "Activity timeline" });
      await expect(timeline.getByText("Changed from New to Contacted.")).toBeAttached();
      await salesPage.getByRole("button", { name: "Add note", exact: true }).tap();
      await salesPage.getByLabel("New note").fill(privateNote);
      await salesPage.getByRole("button", { name: "Add note", exact: true }).tap();
      await expect(salesPage.getByText(privateNote)).toBeVisible();
      await salesPage.getByRole("button", { name: "Schedule follow-up", exact: true }).tap();
      await salesPage.getByLabel("Title", { exact: true }).fill(followUp);
      await salesPage.getByLabel("Due date and time (Morocco time)").fill(`${leadCalendarDate(Date.now() + 172_800_000)}T11:00`);
      await salesPage.getByRole("button", { name: "Schedule follow-up", exact: true }).tap();
      await expect(salesPage.getByRole("list", { name: "Open follow-ups" }).getByText(followUp)).toBeVisible();
    });

    await test.step("Reassignment and suspension remove access from an already-open lead", async () => {
      await managerPage.goto(lead);
      const denial = salesPage.getByRole("heading", { name: en.leadsInbox.accessDenied, exact: true });
      const timeline = managerPage.getByRole("list", { name: "Activity timeline" });
      await setAssignee(managerPage, `${manager.name} · Manager`);
      await expect(denial).toBeVisible();
      await expect(salesPage.getByText(privateNote)).toHaveCount(0);
      await expect(timeline.getByText("Lead reassigned", { exact: true })).toBeVisible();

      await setAssignee(managerPage, `${sales.name} · Sales`);
      await salesPage.goto(lead);
      await expect(salesPage.getByText(privateNote)).toBeVisible();
      await page.goto(roster);
      await page.setViewportSize(devices["Pixel 7"].viewport);
      const salesRow = page.getByRole("listitem", { name: sales.name });
      await expect(salesRow).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await salesRow.getByLabel("Status", { exact: true }).selectOption("suspended");
      await salesRow.getByRole("button", { name: "Save changes" }).click();
      await expect(denial).toBeVisible();
      await expect(salesPage.getByText(followUp)).toHaveCount(0);
      await page.reload();
      await expect(salesRow.getByLabel("Status", { exact: true })).toHaveValue("suspended");
      await expect(managerPage.getByRole("option", { name: `${sales.name} · Sales` })).toHaveCount(0);

      await setAssignee(managerPage, "Unassigned");
      await expect(timeline.getByText("Lead unassigned", { exact: true })).toBeVisible();
      const managerRow = page.getByRole("listitem", { name: manager.name });
      await managerRow.getByLabel("Role", { exact: true }).selectOption("staff");
      await managerRow.getByRole("button", { name: "Save changes" }).click();
      await expect(managerPage.getByRole("heading", { name: en.leadsInbox.accessDenied, exact: true })).toBeVisible();
      await managerPage.goto(inbox);
      await expect(managerPage.getByRole("heading", { name: en.leadsInbox.accessDenied, exact: true })).toBeVisible();
      await managerPage.goto(roster);
      await expect(managerPage.getByRole("heading", { name: en.provider.companyTeam.accessDeniedTitle })).toBeVisible();
      await page.reload();
      await expect(managerRow.getByLabel("Role", { exact: true })).toHaveValue("staff");

      await page.goto(`${inbox}?scope=unassigned`);
      const search = page.getByRole("searchbox", { name: en.leadsInbox.searchLabel });
      await search.fill("no matching contact");
      await expect(page.getByText(en.leadsInbox.emptySearchTitle, { exact: true })).toBeVisible();
      await search.fill(assignedContact);
      await expect(page.getByText(assignedContact, { exact: true })).toBeVisible();
    });
  } finally {
    await Promise.all([managerContext.close(), salesContext.close(), adminContext.close(), visitorContext.close()]);
  }
});

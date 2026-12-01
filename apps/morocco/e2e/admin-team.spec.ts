import { expect, test } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { registerProvider, signInAdmin } from "./fixtures";

test("Platform Owner grants and removes Morocco administrative access", async ({ browser, page }) => {
  const workerContext = await browser.newContext();
  try {
    const worker = await workerContext.newPage();
    const workerEmail = "admin-team-worker@example.test";
    await registerProvider(worker, workerEmail);
    const reference = await worker.getByText(en.adminTeam.accountReference, { exact: true }).locator("..").locator("code").textContent();
    if (!reference) throw new Error("The worker’s account reference is missing.");

    await signInAdmin(page);
    const dashboard = en.workspace.admin.dashboard;
    const publication = page.getByRole("region", { name: dashboard.publicationChart });
    await expect(publication.getByRole("application")).toBeVisible();
    await expect(page.getByRole("heading", { name: dashboard.reviewTitle })).toBeVisible();
    await page.getByRole("navigation", { name: en.workspace.admin.dashboard.navigation })
      .getByRole("link", { name: en.adminTeam.title }).click();
    await expect(page.getByRole("heading", { name: en.adminTeam.title })).toBeVisible();
    await page.getByRole("button", { name: en.adminTeam.add }).click();
    await page.getByLabel(en.adminTeam.accountReference).fill(reference);
    await page.getByRole("button", { name: en.adminTeam.find }).click();
    const role = page.getByRole("checkbox", { name: en.adminTeam.role.country_staff });
    await role.check();
    await page.getByRole("checkbox", { name: en.adminTeam.permission.reviewClaims }).check();
    await page.getByRole("button", { name: en.adminTeam.save }).click();
    await expect(page.getByText(en.adminTeam.saved)).toBeVisible();
    await page.reload();
    const roster = page.getByRole("list", { name: en.adminTeam.members });
    await roster.getByRole("button").filter({ hasText: workerEmail }).click();
    await expect(role).toBeChecked();

    await worker.goto("/en/espace/admin/equipe");
    await expect(worker).toHaveURL(/\/en\/espace\/admin$/);
    for (const route of ["", "/onboarding", "/revendications"]) {
      await worker.goto(`/en/espace${route}`);
      await expect(worker).toHaveURL("/en/espace/admin");
    }
    await worker.goto("/en/espace/compte");
    await expect(worker).toHaveURL("/en/espace/admin/compte");
    await expect(worker.getByText(workerEmail, { exact: true })).toBeVisible();
    await expect(worker.getByRole("link", { name: en.navigation.addActivity })).toHaveCount(0);
    await worker.goto("/en/espace/admin");
    const workload = worker.getByRole("region", { name: dashboard.reviewChart });
    await expect(workload.getByRole("application")).toBeVisible();
    await expect(workload.getByText(dashboard.chartQueues.claims, { exact: true })).toBeVisible();
    await expect(worker.getByRole("region", { name: dashboard.publicationChart })).toHaveCount(0);
    const workerNav = worker.getByRole("navigation", { name: en.workspace.admin.dashboard.navigation });
    await expect(workerNav.getByRole("link", { name: en.workspace.admin.sections.claims })).toBeVisible();
    await expect(workerNav.getByRole("link", { name: en.adminTeam.title })).toHaveCount(0);
    const sections = en.workspace.admin.sections;
    for (const name of [sections.leads, sections.geography, sections.taxonomies]) {
      await expect(workerNav.getByRole("link", { name, exact: true })).toHaveCount(0);
    }
    for (const route of ["leads", "geographie", "taxonomies"]) {
      await worker.goto(`/en/espace/admin/${route}`);
      await expect(worker).toHaveURL("/en/espace/admin");
    }

    await page.getByRole("checkbox", { name: en.adminTeam.permission.reviewLeadOversight }).check();
    await page.getByRole("button", { name: en.adminTeam.save }).click();
    await expect(page.getByText(en.adminTeam.saved)).toBeVisible();
    await worker.reload();
    await workerNav.getByRole("link", { name: sections.leads, exact: true }).click();
    await expect(worker).toHaveURL("/en/espace/admin/leads");
    await expect(worker.getByRole("heading", { name: sections.leads, exact: true })).toBeVisible();

    await page.getByRole("button", { name: en.adminTeam.clear }).click();
    await page.getByRole("button", { name: en.adminTeam.save }).click();
    await expect(roster.getByText(workerEmail, { exact: true })).toHaveCount(0);
    await worker.goto("/en/espace/compte");
    await expect(worker.getByText(workerEmail, { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/ar/espace/admin/equipe");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: ar.adminTeam.title })).toBeVisible();
    await expect(page.getByRole("button", { name: ar.adminTeam.add })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.goto("/ar/espace/admin");
    await expect(page.getByRole("region", { name: ar.workspace.admin.dashboard.publicationChart }).getByRole("application")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  } finally {
    await workerContext.close();
  }
});

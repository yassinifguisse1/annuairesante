import { expect, test, type Page } from "@playwright/test";

import { createListing, registerProvider } from "./fixtures";

async function holdConvexResults(page: Page) {
  let held = true;
  const results: Array<() => void> = [];
  await page.routeWebSocket(/\/sync(?:\?|$)/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      if (held) results.push(() => socket.send(message));
      else socket.send(message);
    });
  });
  return () => {
    held = false;
    for (const send of results.splice(0)) send();
  };
}

test("shows distinct Pipeline and settings layouts while private data loads", async ({ browser, page }) => {
  const slug = "e2e-loading-professional";
  await registerProvider(page, `${slug}@example.test`);
  const workspace = await createListing(page, "professional", "Loading state provider", slug);
  const storageState = await page.context().storageState();

  const cases = [
    { url: `${workspace}/leads?view=pipeline`, name: "lead-pipeline", loaded: "Leads", viewport: { width: 1440, height: 900 } },
    { url: `/en/espace/compte?professional=${slug}&section=locations`, name: "professional-settings", loaded: "Locations", viewport: { width: 390, height: 844 } },
  ];

  for (const { url, name, loaded, viewport } of cases) {
    const context = await browser.newContext({ storageState, viewport });
    try {
      const pending = await context.newPage();
      const release = await holdConvexResults(pending);
      await pending.goto(url, { waitUntil: "domcontentloaded" });
      const skeleton = pending.locator(`[data-loading="${name}"]`);
      await expect(skeleton).toBeVisible();
      await expect(skeleton.getByRole("status")).toHaveText("Loading…");
      await expect(pending.getByRole("heading", { name: loaded, exact: true })).toHaveCount(0);
      if (name === "professional-settings") {
        await expect(skeleton.locator("table")).toBeVisible();
      } else {
        await expect(skeleton.locator("table")).toHaveCount(0);
      }
      expect(await pending.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);

      release();
      await expect(pending.getByRole("heading", { name: loaded, exact: true })).toBeVisible();
      await expect(skeleton).toHaveCount(0);
    } finally {
      await context.close();
    }
  }
});

test("unavailable public records retain their HTTP status", async ({ request }) => {
  const missing = "e2e-loading-absent";
  const paths = [
    `/en/entreprise/${missing}`,
    `/en/professionnel/${missing}`,
    `/en/guides/${missing}`,
    `/en/auteurs/${missing}`,
    `/en/villes/${missing}`,
    `/en/entreprises/${missing}`,
    `/en/materiel-medical/${missing}`,
    `/en/services-a-domicile/${missing}`,
    `/en/professionnels-de-sante/${missing}`,
  ];
  for (const path of paths) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

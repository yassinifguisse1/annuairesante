import { expect, test } from "@playwright/test";

import { createListing, registerProvider, signInAdmin, submitCredentials } from "./fixtures";

test("returns to the protected settings page and persists an account edit", async ({ browser, page }) => {
  const email = "morocco-settings@example.test";
  await registerProvider(page, email);

  const visitor = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const account = await visitor.newPage();
    await account.goto("/en/espace/compte");
    await expect(account).toHaveURL(/\/en\/connexion\?/);
    expect(new URL(account.url()).searchParams.get("returnTo")).toBe("/en/espace/compte");
    await account.getByRole("button", { name: "Create an account", exact: true }).click();
    await expect(account.getByRole("heading", { name: "Create your account" })).toBeFocused();
    await expect(account).toHaveURL((url) =>
      url.searchParams.get("mode") === "register" &&
      url.searchParams.get("returnTo") === "/en/espace/compte",
    );

    const password = account.getByLabel("Password", { exact: true });
    await password.fill("synthetic-visibility-check");
    await account.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await account.getByRole("button", { name: "Hide password" }).click();
    await expect(password).toHaveAttribute("type", "password");
    await account.getByRole("button", { name: "Show password" }).click();

    await account.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(account.getByRole("heading", { name: "Welcome back" })).toBeFocused();
    await expect(account).toHaveURL((url) =>
      !url.searchParams.has("mode") && url.searchParams.get("returnTo") === "/en/espace/compte",
    );
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("");
    await submitCredentials(account, email, "sign-in");
    await expect(account).toHaveURL(/\/en\/espace\/compte$/);

    const name = account.getByLabel("Display Name");
    await name.fill("Morocco browser test");
    await account.getByRole("button", { name: "Save changes" }).click();
    await expect(account.getByText("Changes saved.", { exact: true })).toBeVisible();
    await account.reload();
    await expect(name).toHaveValue("Morocco browser test");
  } finally {
    await visitor.close();
  }
});

test("takes a company from owner onboarding through administrator publication", async ({ browser, page }) => {
  const slug = "morocco-company-browser-test";
  const name = "Morocco Company Browser Test";
  const queue = "/en/espace/admin/entreprises";
  const publicUrl = `/en/entreprise/${slug}`;
  await registerProvider(page, "morocco-company@example.test");
  const workspaceUrl = await createListing(page, "company", name, slug);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();

  await page.goto(`${queue}/${slug}`);
  await expect(page.getByRole("heading", { name: "You Don’t Have Access to Administration" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish company" })).toHaveCount(0);
  expect((await page.request.get(publicUrl)).status()).toBe(404);

  const administrator = await browser.newContext();
  try {
    const review = await administrator.newPage();
    await signInAdmin(review);
    const metrics = review.getByRole("region", { name: "Review statistics" });
    const pending = review.getByRole("region", { name: "Pending Reviews" });
    const activity = review.getByRole("region", { name: "Recent Activity" });
    await expect(metrics.getByRole("link")).toHaveCount(7);
    await expect(pending).toBeVisible();
    await expect(activity).toBeVisible();
    expect((await pending.boundingBox())!.x).toBeLessThan((await activity.boundingBox())!.x);
    await review.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => {
      return (await pending.boundingBox())!.y < (await activity.boundingBox())!.y;
    }).toBe(true);
    expect(await review.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await review.setViewportSize({ width: 1280, height: 720 });

    await metrics.getByRole("link", { name: /Published companies/ }).click();
    await expect(review).toHaveURL(`${queue}?view=published&status=published`);
    await review.goBack();
    // The preview shows only the newest events, whatever specs ran earlier.
    await activity.getByRole("listitem").first().getByRole("link").click();
    await expect(review).toHaveURL(/\/en\/espace\/admin\/activite\/[^/]+$/);
    await review.goBack();
    await activity.getByRole("link", { name: "View all activity" }).click();
    await expect(review).toHaveURL("/en/espace/admin/activite");
    await review.goBack();

    const entry = pending.getByRole("link", { name: new RegExp(`Review listing.*${name}`) });
    await entry.click();
    await expect(review).toHaveURL(new RegExp(`${queue}/${slug}$`));
    await review.getByRole("button", { name: "Publish company" }).click();
    const dialog = review.getByRole("dialog", { name: "Publish this company listing?" });
    await dialog.getByRole("button", { name: "Publish company" }).click();
    await expect(review.getByRole("link", { name: "View public listing" })).toBeVisible();

    await page.goto(workspaceUrl);
    await expect(page.getByRole("link", { name: "View public profile" })).toBeVisible();
    await page.goto(publicUrl);
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  } finally {
    await administrator.close();
  }
});

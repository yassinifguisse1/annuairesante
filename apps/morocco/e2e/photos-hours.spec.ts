import { deflateSync } from "node:zlib";

import { expect, test, type Browser, type Page } from "@playwright/test";

import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createListing, registerProvider, signInAdmin } from "./fixtures";

/**
 * Profile Images and Opening Hours: a provider uploads a real PNG, sees it on
 * the public profile and on a result card, sets split hours (checked with a
 * frozen clock), removes the image, and an administrator removes an image
 * with a history entry. The Arabic profile renders right to left.
 */

const suffix = Date.now().toString(36);
const media = en.provider.media;
const hours = en.provider.hours;

function crc32(bytes: Buffer) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A valid, decodable solid-colour PNG. */
function solidPng(size: number, [r, g, b]: [number, number, number]) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolour
  const row = Buffer.alloc(1 + size * 3);
  for (let x = 0; x < size; x += 1) row.set([r, g, b], 1 + x * 3);
  const pixels = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function submitForReview(page: Page) {
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("button", { name: "Withdraw from review" })).toBeVisible();
}

async function publishCompany(browser: Browser, name: string) {
  const administrator = await browser.newContext();
  try {
    const review = await administrator.newPage();
    await signInAdmin(review);
    await review.goto("/en/espace/admin/entreprises");
    await review.getByRole("row").filter({ hasText: name }).getByRole("link", { name: "Review listing" }).click();
    await review.getByRole("button", { name: "Publish company" }).click();
    await review.getByRole("dialog").getByRole("button", { name: "Publish company" }).click();
    await expect(review.getByRole("link", { name: "View public listing" })).toBeVisible();
  } finally {
    await administrator.close();
  }
}

async function uploadImage(page: Page, workspace: string, png: Buffer) {
  await page.goto(`${workspace}?section=practical`);
  await page.getByTestId("profile-image-input").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByTestId("profile-image-preview")).toBeVisible();
  await page.getByRole("button", { name: media.upload }).click();
  await expect(page.locator("button", { hasText: media.replace })).toBeVisible();
}

test("a provider adds a logo and split opening hours, then removes the logo", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const name = `Clinique Horaires ${suffix}`;
  const slug = `e2e-hours-${suffix}`;

  await registerProvider(page, `hours-owner-${suffix}@example.test`);
  const workspace = await createListing(page, "company", name, slug);
  await submitForReview(page);
  await publishCompany(browser, name);

  await test.step("Upload a PNG logo", async () => {
    await uploadImage(page, workspace, solidPng(128, [8, 127, 120]));
    await expect(page.getByText(media.verificationNote)).toBeVisible();
  });

  await test.step("Set split weekday hours with copy-to-weekdays and close Sunday", async () => {
    await page.goto(`${workspace}?section=practical`);
    const form = page.getByTestId("opening-hours-form");
    const monday = form.locator('li[data-day="mon"]');
    await monday.getByText(hours.kinds.intervals, { exact: true }).click();
    await monday.getByLabel(hours.opens).first().fill("09:00");
    await monday.getByLabel(hours.closes).first().fill("12:30");
    await monday.getByRole("button", { name: hours.addInterval }).click();
    await monday.getByLabel(hours.opens).nth(1).fill("15:00");
    await monday.getByLabel(hours.closes).nth(1).fill("19:00");
    await monday.getByRole("button", { name: hours.copyMonday }).click();
    await expect(form.locator('li[data-day="fri"]').getByLabel(hours.opens)).toHaveCount(2);
    await form.locator('li[data-day="sat"]').getByText(hours.kinds.closed, { exact: true }).click();
    await form.locator('li[data-day="sun"]').getByText(hours.kinds.closed, { exact: true }).click();
    await form.getByRole("button", { name: en.provider.save }).click();
    await expect(form.getByRole("button", { name: en.provider.save })).toBeDisabled();
  });

  const visitor = await browser.newContext();
  try {
    const listing = await visitor.newPage();

    await test.step("The public profile shows the logo and the open status at a frozen Monday 10:00", async () => {
      // Monday 7 December 2026, 10:00 in Casablanca (UTC+1).
      await listing.clock.setFixedTime(new Date("2026-12-07T09:00:00Z"));
      await listing.goto(`/en/entreprise/${slug}`);
      await expect(listing.getByTestId("listing-avatar-image").first()).toBeVisible();
      const table = listing.getByTestId("opening-hours").first();
      await expect(table.getByTestId("opening-hours-status")).toHaveAttribute("data-state", "open");
      await expect(table.getByTestId("opening-hours-status")).toContainText("Closes at 12:30");
      await expect(table.locator('[data-today]')).toContainText(en.openingHours.days.mon);
    });

    await test.step("During the lunch break the listing is closed and reopens at 15:00", async () => {
      await listing.clock.setFixedTime(new Date("2026-12-07T12:30:00Z"));
      await listing.reload();
      const status = listing.getByTestId("opening-hours").first().getByTestId("opening-hours-status");
      await expect(status).toHaveAttribute("data-state", "closed");
      await expect(status).toContainText("Opens at 15:00");
    });

    await test.step("The result card shows the logo and a compact status", async () => {
      await listing.goto(`/en/entreprises?q=${encodeURIComponent(name)}`);
      const card = listing.getByRole("article").filter({ hasText: name });
      await expect(card.getByTestId("listing-avatar-image")).toBeVisible();
      await expect(card.getByTestId("opening-status")).toBeVisible();
    });

    await test.step("The Arabic profile renders right to left", async () => {
      await listing.goto(`/ar/entreprise/${slug}`);
      await expect(listing.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(listing.getByRole("heading", { name: ar.practicalDetails.openingHours })).toBeVisible();
    });
  } finally {
    await visitor.close();
  }

  await test.step("Removing the logo deletes it and the placeholder returns", async () => {
    await page.goto(`${workspace}?section=practical`);
    await page.getByRole("button", { name: en.provider.settings.removeTitle.replace("{name}", media.logoTitle) }).click();
    await page.getByRole("dialog").getByRole("button", { name: en.provider.remove }).click();
    await expect(page.locator("button", { hasText: media.choose })).toBeVisible();
    const anonymous = await browser.newContext();
    try {
      const listing = await anonymous.newPage();
      await listing.goto(`/en/entreprise/${slug}`);
      await expect(listing.getByTestId("listing-avatar-placeholder").first()).toBeVisible();
      await expect(listing.getByTestId("listing-avatar-image")).toHaveCount(0);
    } finally {
      await anonymous.close();
    }
  });
});

test("an administrator removes a provider's logo and the history records it", async ({ browser, page }) => {
  test.setTimeout(150_000);
  const name = `Admin Logo ${suffix}`;
  const slug = `e2e-admin-logo-${suffix}`;

  await registerProvider(page, `logo-owner-${suffix}@example.test`);
  const workspace = await createListing(page, "company", name, slug);
  await uploadImage(page, workspace, solidPng(96, [200, 60, 40]));
  await page.goto(workspace);
  await submitForReview(page);
  // History is shown once a listing has been published.
  await publishCompany(browser, name);

  const administrator = await browser.newContext();
  try {
    const admin = await administrator.newPage();
    await signInAdmin(admin);
    await admin.goto(`/en/espace/admin/entreprises/${slug}?section=practical`);
    await admin.getByRole("button", { name: en.provider.settings.removeTitle.replace("{name}", media.logoTitle) }).click();
    await admin.getByRole("dialog").getByRole("button", { name: en.provider.remove }).click();
    await expect(admin.locator("button", { hasText: media.choose })).toBeVisible();

    await admin.goto(`/en/espace/admin/entreprises/${slug}`);
    await admin.getByRole("region", { name: "Listing activity" }).getByRole("button", { name: en.adminListingDetail.kinds.media }).click();
    await expect(admin.getByText(new RegExp(`^${en.adminListingDetail.mediaActions.removed} by`)).first()).toBeVisible();
  } finally {
    await administrator.close();
  }
});

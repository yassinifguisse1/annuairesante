import { expect, test } from "@playwright/test";

import { createListing, registerProvider, signInAdmin } from "./fixtures";

const statement = "The attached document belongs to my Morocco browser test listing.";
const question = "Please confirm whose name appears on the uploaded document.";
const reply = "The owner named in the document manages this listing.";
const pdf = Buffer.from("%PDF-1.4\nSynthetic verification fixture\n%%EOF\n");
// The company run uses an Arabic file name: download headers must stay valid for non-ASCII names.
const testFiles = {
  professional: { name: "synthetic-verification.pdf", mimeType: "application/pdf", buffer: pdf },
  company: { name: "سجل-تجاري.pdf", mimeType: "application/pdf", buffer: pdf },
} as const;
const revocationReason = "The registration document expired during the browser test.";

for (const kind of ["professional", "company"] as const) {
  test(`completes the ${kind} verification workflow with private evidence`, async ({ browser, page }) => {
    const professional = kind === "professional";
    const testFile = testFiles[kind];
    const requiredDocument = professional ? "Professional authorization" : "Company registration document";
    const level = professional ? "Professional verification" : "Company verification";
    const verifiedStatus = professional ? "Professional verified" : "Company verified";
    const queue = `/en/espace/admin/verification?type=${kind}`;
    if (professional) await page.setViewportSize({ width: 390, height: 844 });

    await registerProvider(page, `verify-${kind}@example.test`);
    const listing = await createListing(page, kind, `E2E verification ${kind}`, `e2e-verify-${kind}`);
    await page.goto(`${listing}?section=verification`);

    const form = page.getByRole("form", { name: professional ? "Verify your professional profile" : "Verify your company" });
    const submit = form.getByRole("button", { name: "Submit for review" });
    await submit.click();
    await expect(form.getByRole("alert")).toHaveText(`Add this required document to continue: ${requiredDocument}.`);
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose file" }).click();
    await (await chooser).setFiles(testFile);
    await page.getByRole("textbox", { name: /Add a short note/ }).fill(statement);

    if (professional) {
      const uploadUrl = "**/api/storage/upload?*";
      await page.route(uploadUrl, (route) => route.abort("failed"), { times: 1 });
      await submit.click();
      await expect(form.getByRole("alert")).toHaveText("The action failed. Check the information and try again.");
      await expect(page.getByText(testFile.name, { exact: true })).toBeVisible();
      await expect(page.getByText("Draft", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    }

    await submit.click();
    await expect(page.getByRole("heading", { name: "Request sent for review" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Request sent for review" })).toBeVisible();
    const evidencePath = await page.getByRole("link", { name: testFile.name }).getAttribute("href");
    if (!evidencePath) throw new Error("The submitted document has no download link.");
    expect(evidencePath).toMatch(new RegExp(`^/api/verification-evidence/${kind}/`));

    const ownerFile = await page.request.get(evidencePath);
    expect(ownerFile.status()).toBe(200);
    expect(ownerFile.headers()["cache-control"]).toBe("private, no-store");
    expect(ownerFile.headers()["content-disposition"]).toContain(
      professional ? `filename="${testFile.name}"` : `filename*=UTF-8''${encodeURIComponent(testFile.name)}`,
    );
    expect(await ownerFile.body()).toEqual(testFile.buffer);

    const outsider = await browser.newContext();
    const administrator = await browser.newContext();
    try {
      expect((await outsider.request.get(evidencePath)).status()).toBe(401);
      await registerProvider(await outsider.newPage(), `other-${kind}@example.test`);
      expect((await outsider.request.get(evidencePath)).status()).toBe(403);

      const review = await administrator.newPage();
      await signInAdmin(review);
      await review.goto(queue);
      await expect(review.getByText(statement, { exact: true })).toBeVisible();
      expect((await review.request.get(evidencePath)).status()).toBe(200);
      await review.getByRole("button", { name: "Request more information" }).click();
      const informationDialog = review.getByRole("dialog", { name: "Request more information" });
      await informationDialog.getByLabel("Required additional information").fill(question);
      await informationDialog.getByRole("button", { name: "Request this information" }).click();

      await expect(page.getByRole("heading", { name: "Reply to the review team" })).toBeVisible();
      await expect(page.getByText(question, { exact: true })).toBeVisible();
      await expect(page.getByText(statement, { exact: true })).toBeVisible();
      await page.getByRole("textbox", { name: "Your response to the administration" }).fill(reply);
      await page.getByRole("button", { name: "Send response" }).click();
      await expect(page.getByRole("heading", { name: "Request sent for review" })).toBeVisible();

      await expect(review.getByText(reply, { exact: true })).toBeVisible();
      await review.getByRole("button", { name: "Approve verification" }).click();
      await review.getByRole("dialog", { name: "Confirm approval" }).getByRole("button", { name: "Confirm verification" }).click();
      await expect(page.getByText(verifiedStatus, { exact: true })).toBeVisible();
      const history = page.getByRole("row").filter({ hasText: level });
      await expect(history.getByText("Approved", { exact: true })).toBeVisible();

      if (!professional) {
        await review.goto(`${queue}&status=all`);
        await review.getByRole("button", { name: "Revoke current verification" }).click();
        const revocation = review.getByRole("dialog", { name: "Revoke current verification" });
        await revocation.getByLabel("Reason for revocation").fill(revocationReason);
        await revocation.getByRole("button", { name: "Confirm revocation" }).click();
        await expect(review.getByRole("status").filter({ hasText: "Verification revoked" })).toBeVisible();
        await expect(page.getByText(verifiedStatus, { exact: true })).toHaveCount(0);
        expect((await review.request.get(evidencePath)).status()).toBe(200);
      }
    } finally {
      await outsider.close();
      await administrator.close();
    }
  });
}

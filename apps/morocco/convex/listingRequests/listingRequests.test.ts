/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import {
  REQUEST_LIMIT_PER_EMAIL,
  REQUEST_LIMIT_PER_TARGET,
  REQUEST_UPLOADS_PER_TOKEN,
} from "./helpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const HOUR = 60 * 60 * 1000;
const page = { numItems: 20, cursor: null };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email }));
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return { authenticated, countryUser };
}

async function grant(t: TestBackend, countryUserId: Id<"countryUsers">, keys: PermissionKey[]) {
  await t.run(async (ctx) => {
    for (const key of keys) {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", key)).unique();
      if (permission === null) throw new Error(`Missing permission ${key}`);
      await ctx.db.insert("permissionAssignments", {
        countryUserId, permissionId: permission._id, grantedBy: countryUserId, createdAt: Date.now(),
      });
    }
  });
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const reviewer = await createUser(t, "reviewer@example.ma");
  await grant(t, reviewer.countryUser._id, ["privacy.requests.manage"]);
  const outsider = await createUser(t, "outsider@example.ma");
  const now = Date.now();
  const [professionalId, draftId, companyId] = await t.run(async (ctx) => Promise.all([
    ctx.db.insert("professionals", {
      slug: "dr-public", displayName: "Dr Public", profileStatus: "published",
      verificationStatus: "unverified", publishedAt: now, updatedAt: now,
    }),
    ctx.db.insert("professionals", {
      slug: "dr-draft", displayName: "Dr Draft", profileStatus: "draft",
      verificationStatus: "unverified", updatedAt: now,
    }),
    ctx.db.insert("companies", {
      slug: "clinique-publique", displayName: "Clinique Publique", profileStatus: "published",
      verificationStatus: "unverified", publishedAt: now, updatedAt: now,
    }),
  ]));
  return { t, reviewer, outsider, professionalId, draftId, companyId };
}

let tokenCounter = 0;
function request(overrides: Record<string, unknown> = {}) {
  tokenCounter += 1;
  return {
    targetKind: "professional" as const,
    slug: "dr-public",
    requestType: "removal" as const,
    requesterName: "  Amina   Alaoui ",
    requesterEmail: "Amina@Example.ma",
    relationship: "subject" as const,
    message: "Please remove my listing from the directory.",
    submissionToken: `token-${tokenCounter}-abcdef`,
    ...overrides,
  };
}

async function onlyRequest(t: TestBackend) {
  const rows = await t.run((ctx) => ctx.db.query("listingRequests").collect());
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

describe("public listing request submission", () => {
  it("stores a normalized request with a submitted event and returns only a receipt", async () => {
    const { t, professionalId } = await setup();
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, request()))
      .resolves.toEqual({ status: "received" });
    const stored = await onlyRequest(t);
    expect(stored).toMatchObject({
      targetKind: "professional",
      professionalId,
      requesterName: "Amina Alaoui",
      requesterEmail: "Amina@Example.ma",
      requesterEmailNormalized: "amina@example.ma",
      status: "new",
    });
    const events = await t.run((ctx) => ctx.db.query("listingRequestEvents").collect());
    expect(events).toMatchObject([{ requestId: stored._id, eventType: "submitted", status: "new" }]);
  });

  it("accepts company targets", async () => {
    const { t, companyId } = await setup();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request({
      targetKind: "company", slug: "clinique-publique", requestType: "correction",
    }));
    expect(await onlyRequest(t)).toMatchObject({ targetKind: "company", companyId, requestType: "correction" });
  });

  it.each([
    [{ requesterName: "   " }, "INVALID_REQUESTER_NAME"],
    [{ requesterEmail: "not-an-email" }, "INVALID_REQUESTER_EMAIL"],
    [{ message: "too short" }, "INVALID_REQUEST_MESSAGE"],
    [{ message: "x".repeat(4_001) }, "INVALID_REQUEST_MESSAGE"],
    [{ submissionToken: "short" }, "INVALID_REQUEST_SUBMISSION_TOKEN"],
    [{ slug: "dr-draft" }, "LISTING_REQUEST_TARGET_UNAVAILABLE"],
    [{ slug: "Not A Slug" }, "LISTING_REQUEST_TARGET_UNAVAILABLE"],
    [{ hpField: "bot" }, "LISTING_REQUEST_REJECTED"],
  ])("rejects invalid input %o", async (overrides, code) => {
    const { t } = await setup();
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, request(overrides)))
      .rejects.toThrow(code);
    expect(await t.run((ctx) => ctx.db.query("listingRequests").collect())).toHaveLength(0);
  });

  it("deduplicates a retried submission token", async () => {
    const { t } = await setup();
    const args = request();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, args);
    await t.mutation(api.listingRequests.mutations.submitListingRequest, args);
    await onlyRequest(t);
  });

  it("rate-limits per requester email and per listing", async () => {
    const { t } = await setup();
    for (let index = 0; index < REQUEST_LIMIT_PER_EMAIL; index += 1) {
      await t.mutation(api.listingRequests.mutations.submitListingRequest, request());
    }
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requesterEmail: "amina@example.ma" })))
      .rejects.toThrow("LISTING_REQUEST_RATE_LIMITED");
    for (let index = REQUEST_LIMIT_PER_EMAIL; index < REQUEST_LIMIT_PER_TARGET; index += 1) {
      await t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requesterEmail: `other${index}@example.ma` }));
    }
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requesterEmail: "new@example.ma" })))
      .rejects.toThrow("LISTING_REQUEST_RATE_LIMITED");
    vi.setSystemTime(Date.now() + HOUR + 1);
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, request()))
      .resolves.toEqual({ status: "received" });
  });
});

describe("listing request attachments", () => {
  function store(t: TestBackend, type = "application/pdf") {
    return t.run((ctx) => ctx.storage.store(new Blob(["%PDF-1.4 proof"], { type })));
  }

  it("attaches a file uploaded through a grant for the same submission token", async () => {
    const { t } = await setup();
    const args = request();
    await t.mutation(api.listingRequests.mutations.generateListingRequestUploadUrl, { submissionToken: args.submissionToken });
    const storageId = await store(t);
    await t.mutation(api.listingRequests.mutations.submitListingRequest, {
      ...args, attachment: { storageId, fileName: "../cin.pdf", contentType: "application/pdf" },
    });
    const stored = await onlyRequest(t);
    expect(stored.attachmentStorageId).toBe(storageId);
    expect(stored.attachment).toMatchObject({ fileName: "..cin.pdf", contentType: "application/pdf" });

    // The upload sweep never deletes an attached request file.
    vi.setSystemTime(Date.now() + 3 * HOUR);
    await t.mutation(internal.verification.cleanup.sweepUnattachedVerificationUploads, {});
    expect(await t.run(async (ctx) => (await ctx.db.system.get(storageId)) !== null)).toBe(true);
  });

  it("refuses a blob without a grant for this token, or with a disallowed type", async () => {
    const { t } = await setup();
    const storageId = await store(t);
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, {
      ...request(), attachment: { storageId, fileName: "cin.pdf", contentType: "application/pdf" },
    })).rejects.toThrow("INVALID_REQUEST_ATTACHMENT");

    const args = request();
    await t.mutation(api.listingRequests.mutations.generateListingRequestUploadUrl, { submissionToken: args.submissionToken });
    const script = await store(t, "text/html");
    await expect(t.mutation(api.listingRequests.mutations.submitListingRequest, {
      ...args, attachment: { storageId: script, fileName: "page.html", contentType: "text/html" },
    })).rejects.toThrow("INVALID_EVIDENCE_FILE");
  });

  it("limits upload URLs per submission token and sweeps abandoned uploads", async () => {
    const { t } = await setup();
    const submissionToken = "upload-token-123";
    for (let index = 0; index < REQUEST_UPLOADS_PER_TOKEN; index += 1) {
      await t.mutation(api.listingRequests.mutations.generateListingRequestUploadUrl, { submissionToken });
    }
    await expect(t.mutation(api.listingRequests.mutations.generateListingRequestUploadUrl, { submissionToken }))
      .rejects.toThrow("LISTING_REQUEST_RATE_LIMITED");
    const abandoned = await store(t);
    vi.setSystemTime(Date.now() + 3 * HOUR);
    await t.mutation(internal.verification.cleanup.sweepUnattachedVerificationUploads, {});
    expect(await t.run(async (ctx) => (await ctx.db.system.get(abandoned)) !== null)).toBe(false);
  });
});

describe("admin listing request queue", () => {
  it("requires privacy.requests.manage for every admin function", async () => {
    const { t, outsider } = await setup();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request());
    const { _id } = await onlyRequest(t);
    await expect(outsider.authenticated.query(api.listingRequests.queries.listListingRequests, { paginationOpts: page }))
      .rejects.toThrow("FORBIDDEN");
    await expect(outsider.authenticated.query(api.listingRequests.queries.getListingRequest, { requestId: _id }))
      .rejects.toThrow("FORBIDDEN");
    await expect(outsider.authenticated.mutation(api.listingRequests.mutations.updateListingRequestStatus, {
      requestId: _id, status: "in_progress", expectedStatus: "new",
    })).rejects.toThrow("FORBIDDEN");
    await expect(outsider.authenticated.mutation(api.listingRequests.mutations.addListingRequestNote, {
      requestId: _id, note: "Hi",
    })).rejects.toThrow("FORBIDDEN");
  });

  it("filters by status and type through indexes, newest first", async () => {
    const { t, reviewer } = await setup();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requestType: "correction", requesterEmail: "a@example.ma" }));
    vi.setSystemTime(Date.now() + 1_000);
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requestType: "removal", requesterEmail: "b@example.ma" }));
    const list = (args: Record<string, unknown>) =>
      reviewer.authenticated.query(api.listingRequests.queries.listListingRequests, { ...args, paginationOpts: page });
    expect((await list({})).page.map((row) => row.requestType)).toEqual(["removal", "correction"]);
    expect((await list({ requestType: "correction" })).page).toHaveLength(1);
    expect((await list({ status: "resolved" })).page).toHaveLength(0);
    expect((await list({ status: "new", requestType: "removal" })).page).toMatchObject([
      { requestType: "removal", target: { slug: "dr-public", displayName: "Dr Public" } },
    ]);
  });

  it("enforces transitions, requires a reason to close, and records history and notes", async () => {
    const { t, reviewer } = await setup();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request());
    const { _id: requestId } = await onlyRequest(t);
    const update = (args: { status: "new" | "in_progress" | "resolved" | "rejected"; expectedStatus: "new" | "in_progress" | "resolved" | "rejected"; reason?: string }) =>
      reviewer.authenticated.mutation(api.listingRequests.mutations.updateListingRequestStatus, { requestId, ...args });

    await expect(update({ status: "resolved", expectedStatus: "new" })).rejects.toThrow("RESOLUTION_REASON_REQUIRED");
    await expect(update({ status: "in_progress", expectedStatus: "resolved" })).rejects.toThrow("LISTING_REQUEST_STATUS_CHANGED");
    await update({ status: "in_progress", expectedStatus: "new" });
    await reviewer.authenticated.mutation(api.listingRequests.mutations.addListingRequestNote, { requestId, note: " Called the clinic. " });
    await update({ status: "resolved", expectedStatus: "in_progress", reason: "Listing archived" });
    await expect(update({ status: "rejected", expectedStatus: "resolved", reason: "x" })).rejects.toThrow("INVALID_LISTING_REQUEST_TRANSITION");

    const detail = await reviewer.authenticated.query(api.listingRequests.queries.getListingRequest, { requestId });
    expect(detail).toMatchObject({
      status: "resolved",
      resolutionReason: "Listing archived",
      decidedByName: expect.any(String),
      requesterEmail: "Amina@Example.ma",
      target: { kind: "professional", slug: "dr-public" },
    });
    expect(detail?.events.map((event) => [event.eventType, event.status, event.note, event.reason])).toEqual([
      ["status_changed", "resolved", null, "Listing archived"],
      ["note_added", null, "Called the clinic.", null],
      ["status_changed", "in_progress", null, null],
      ["submitted", "new", null, null],
    ]);

    // Reopening clears the decision.
    await update({ status: "in_progress", expectedStatus: "resolved" });
    expect(await reviewer.authenticated.query(api.listingRequests.queries.getListingRequest, { requestId }))
      .toMatchObject({ status: "in_progress", resolutionReason: null, decidedAt: null });
  });

  it("never changes the listing when a removal request is resolved", async () => {
    const { t, reviewer, professionalId } = await setup();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request());
    const { _id: requestId } = await onlyRequest(t);
    await reviewer.authenticated.mutation(api.listingRequests.mutations.updateListingRequestStatus, {
      requestId, status: "resolved", expectedStatus: "new", reason: "Handled",
    });
    expect(await t.run((ctx) => ctx.db.get("professionals", professionalId))).toMatchObject({ profileStatus: "published" });
  });

  it("returns null for unknown request ids and counts open requests on the overview", async () => {
    const { t, reviewer } = await setup();
    expect(await reviewer.authenticated.query(api.listingRequests.queries.getListingRequest, { requestId: "nope" })).toBeNull();
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requesterEmail: "a@example.ma" }));
    await t.mutation(api.listingRequests.mutations.submitListingRequest, request({ requesterEmail: "b@example.ma" }));
    expect(await reviewer.authenticated.query(api.adminOverview.queries.getOverview, {}))
      .toMatchObject({ openListingRequests: { count: 2, capped: false }, claims: null });
  });
});

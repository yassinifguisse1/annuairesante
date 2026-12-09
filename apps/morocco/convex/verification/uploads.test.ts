/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import {
  MAXIMUM_EVIDENCE_FILES_PER_REQUEST,
  MAXIMUM_UPLOAD_GRANTS_PER_HOUR,
} from "./helpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;

const STATEMENT = "I am the professional represented by this listing.";
const HOUR = 60 * 60 * 1000;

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

async function createDraft(t: TestBackend, slug: string) {
  const owner = await createUser(t, `${slug}@example.ma`);
  const professionalId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("professionals", {
      slug, displayName: "Dr " + slug, profileStatus: "published",
      verificationStatus: "unverified", publishedAt: Date.now(), updatedAt: Date.now(),
    });
    await ctx.db.insert("professionalMembers", {
      professionalId: id, countryUserId: owner.countryUser._id,
      role: "owner", status: "active", updatedAt: Date.now(),
    });
    return id;
  });
  const { requestId } = await owner.authenticated.mutation(
    api.verification.mutations.startProfessionalVerification,
    { professionalId, requestedLevel: "identity", applicantStatement: STATEMENT },
  );
  return { owner, professionalId, requestId };
}

function mint(user: TestUser, requestId: Id<"professionalVerificationRequests">) {
  return user.authenticated.mutation(api.verification.mutations.generateVerificationUploadUrl, {
    target: { kind: "professional", requestId },
  });
}

function store(t: TestBackend, type = "application/pdf", body = "%PDF-1.4 evidence") {
  return t.run((ctx) => ctx.storage.store(new Blob([body], { type })));
}

function attach(
  user: TestUser,
  requestId: Id<"professionalVerificationRequests">,
  storageId: Id<"_storage">,
  contentType = "application/pdf",
) {
  return user.authenticated.mutation(api.verification.mutations.attachProfessionalVerificationEvidence, {
    requestId, storageId, kind: "identity_document", fileName: "cin.pdf", contentType,
  });
}

function blobExists(t: TestBackend, storageId: Id<"_storage">) {
  return t.run(async (ctx) => (await ctx.db.system.get(storageId)) !== null);
}

function sweep(t: TestBackend) {
  return t.mutation(internal.verification.cleanup.sweepUnattachedVerificationUploads, {});
}

describe("verification upload URL rate limit", () => {
  it("refuses an account over the hourly limit and allows it again an hour later", async () => {
    const t = createConvexTest(schema);
    const { owner, requestId } = await createDraft(t, "dr-rate");
    const other = await createDraft(t, "dr-rate-other");
    for (let index = 0; index < MAXIMUM_UPLOAD_GRANTS_PER_HOUR; index += 1) {
      await expect(mint(owner, requestId)).resolves.toEqual(expect.any(String));
    }
    await expect(mint(owner, requestId)).rejects.toThrow("VERIFICATION_UPLOAD_RATE_LIMITED");
    // The limit is per account.
    await expect(mint(other.owner, other.requestId)).resolves.toEqual(expect.any(String));

    vi.setSystemTime(Date.now() + HOUR + 1);
    await expect(mint(owner, requestId)).resolves.toEqual(expect.any(String));
  });
});

describe("attaching verification evidence", () => {
  it("rejects a blob the caller did not mint an upload URL for, without deleting it", async () => {
    const t = createConvexTest(schema);
    const victim = await createDraft(t, "dr-victim");
    const attacker = await createDraft(t, "dr-attacker");
    await mint(victim.owner, victim.requestId);
    const victimBlob = await store(t);

    // No grant at all.
    await expect(attach(attacker.owner, attacker.requestId, victimBlob)).rejects.toThrow(
      "not uploaded for this verification request",
    );
    // A grant minted for a different request does not cover this one.
    await mint(attacker.owner, attacker.requestId);
    await expect(attach(attacker.owner, victim.requestId, victimBlob)).rejects.toThrow();
    expect(await blobExists(t, victimBlob)).toBe(true);

    await expect(attach(victim.owner, victim.requestId, victimBlob)).resolves.toEqual(expect.any(String));
  });

  it("rejects an unknown or already attached storage ID before any other check", async () => {
    const t = createConvexTest(schema);
    const { owner, requestId } = await createDraft(t, "dr-unknown");
    const other = await createDraft(t, "dr-unknown-other");
    await mint(owner, requestId);
    const storageId = await store(t);
    await attach(owner, requestId, storageId);

    // Already attached: refused even for a caller with no access to the request.
    await expect(attach(other.owner, requestId, storageId)).rejects.toThrow("already attached");

    const gone = await store(t);
    await t.run((ctx) => ctx.storage.delete(gone));
    await expect(attach(owner, requestId, gone)).rejects.toThrow("Uploaded file was not found");
  });

  it("consumes the grant so one URL cannot attach two blobs", async () => {
    const t = createConvexTest(schema);
    const { owner, requestId } = await createDraft(t, "dr-single-use");
    await mint(owner, requestId);
    const first = await store(t);
    const second = await store(t);
    await attach(owner, requestId, first);
    await expect(attach(owner, requestId, second)).rejects.toThrow("not uploaded for this verification request");
  });

  it("keeps a blob rejected for its type or for the file limit until the sweep removes it", async () => {
    const t = createConvexTest(schema);
    const { owner, requestId } = await createDraft(t, "dr-rejected");
    await mint(owner, requestId);
    const wrongType = await store(t, "text/plain", "notes");
    await expect(attach(owner, requestId, wrongType, "text/plain")).rejects.toThrow();
    expect(await blobExists(t, wrongType)).toBe(true);

    for (let index = 0; index < MAXIMUM_EVIDENCE_FILES_PER_REQUEST; index += 1) {
      await mint(owner, requestId);
      await attach(owner, requestId, await store(t));
    }
    await mint(owner, requestId);
    const overLimit = await store(t);
    await expect(attach(owner, requestId, overLimit)).rejects.toThrow("maximum number of evidence files");
    expect(await blobExists(t, overLimit)).toBe(true);
  });
});

describe("scheduled sweep of unattached verification uploads", () => {
  it("deletes old unattached verification uploads and keeps attached and unrelated blobs", async () => {
    const t = createConvexTest(schema);
    const { owner, requestId } = await createDraft(t, "dr-sweep");
    const unrelated = await store(t, "image/png", "not a verification upload");

    vi.setSystemTime(Date.now() + 3 * HOUR);
    await mint(owner, requestId);
    const attached = await store(t);
    await attach(owner, requestId, attached);
    await mint(owner, requestId);
    const rejected = await store(t, "text/plain", "notes");
    await expect(attach(owner, requestId, rejected, "text/plain")).rejects.toThrow();
    await mint(owner, requestId);
    const abandoned = await store(t);

    // Too recent to sweep.
    await expect(sweep(t)).resolves.toEqual({ deleted: 0, prunedGrants: 0 });
    expect(await blobExists(t, rejected)).toBe(true);

    vi.setSystemTime(Date.now() + 2 * HOUR + 1);
    await expect(sweep(t)).resolves.toEqual({ deleted: 2, prunedGrants: 0 });
    expect(await blobExists(t, rejected)).toBe(false);
    expect(await blobExists(t, abandoned)).toBe(false);
    expect(await blobExists(t, attached)).toBe(true);
    expect(await blobExists(t, unrelated)).toBe(true);

    // The watermark means a second run has nothing left to inspect.
    await expect(sweep(t)).resolves.toEqual({ deleted: 0, prunedGrants: 0 });

    vi.setSystemTime(Date.now() + 24 * HOUR);
    await expect(sweep(t)).resolves.toEqual({ deleted: 0, prunedGrants: 3 });
    expect(await blobExists(t, attached)).toBe(true);
  });
});

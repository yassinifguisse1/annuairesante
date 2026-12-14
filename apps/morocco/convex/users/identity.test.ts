import { Buffer } from "node:buffer";
import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { resolveOAuthIdentity } from "./identity";
import { createConvexTest } from "../test.setup";

const issuer = "https://auth.morocco.example.test";
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
  .export({ format: "pem", type: "pkcs8" }).toString();
const password = "a-long-enough-passphrase";
type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("EMAIL_DEV_OUTBOX", "enabled");
  vi.stubEnv("SITE_URL", "https://morocco.example.test");
  vi.stubEnv("CONVEX_SITE_URL", issuer);
  vi.stubEnv("JWT_PRIVATE_KEY", fakeKey);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Moves past the one-code-per-minute limit between code emails. */
function nextMinute() {
  vi.setSystemTime(Date.now() + 61_000);
}

async function latestCode(t: TestBackend, to: string) {
  const mail = await t.run(async (ctx) => (await ctx.db.query("devEmailOutbox").order("desc").take(20))
    .find((row) => row.to === to));
  const code = mail?.text.split("\n")[2];
  if (!code || !/^[A-F0-9]{10}$/.test(code)) throw new Error(`No code for ${to}.`);
  return code;
}

function subjectOf(result: unknown) {
  const token = (result as { tokens?: { token: string } | null }).tokens?.token;
  if (!token) throw new Error("No session tokens.");
  const payload = token.split(".")[1] ?? "";
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).sub as string;
}

/** A code was sent instead of a session being issued. */
function expectNoSession(result: unknown) {
  expect((result as { tokens?: unknown }).tokens ?? null).toBeNull();
}

function client(t: TestBackend, subject: string) {
  return t.withIdentity({ issuer, subject });
}

function authUserIdOf(subject: string) {
  return subject.split("|")[0] as Id<"users">;
}

async function signUpWithPassword(t: TestBackend, email: string) {
  const started = await t.action(api.auth.signIn, { provider: "password", params: { email, password, flow: "signUp" } });
  expectNoSession(started);
  const code = await latestCode(t, email);
  const signedIn = await t.action(api.auth.signIn, {
    provider: "password", params: { email, code, flow: "email-verification" },
  });
  const subject = subjectOf(signedIn);
  const user = await client(t, subject).mutation(api.users.mutations.ensureCurrentUser, {});
  return { subject, user };
}

async function signInWithEmailCode(t: TestBackend, email: string) {
  nextMinute();
  await t.action(api.auth.signIn, { provider: "email-code", params: { email } });
  const code = await latestCode(t, email);
  return subjectOf(await t.action(api.auth.signIn, { provider: "email-code", params: { email, code } }));
}

/** A password account created before email confirmation was required. */
async function legacyUnverifiedAccount(t: TestBackend, email: string) {
  const { userId, sessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 600_000 });
    return { userId, sessionId };
  });
  const user = await client(t, `${userId}|${sessionId}`).mutation(api.users.mutations.ensureCurrentUser, {});
  return { userId, user };
}

async function suspend(t: TestBackend, countryUserId: Id<"countryUsers">) {
  await t.run((ctx) => ctx.db.patch("countryUsers", countryUserId, { status: "suspended" }));
}

describe("one identity per verified email", () => {
  it("confirms the email on password sign-up before any session exists", async () => {
    const t = createConvexTest(schema);
    const { subject, user } = await signUpWithPassword(t, "doctor@example.test");
    expect(user.email).toBe("doctor@example.test");
    const authUser = await t.run((ctx) => ctx.db.get("users", authUserIdOf(subject)));
    expect(authUser?.emailVerificationTime).toEqual(expect.any(Number));

    nextMinute();
    const again = await t.action(api.auth.signIn, {
      provider: "password", params: { email: "doctor@example.test", password, flow: "signIn" },
    });
    expect(subjectOf(again).split("|")[0]).toBe(authUserIdOf(subject));
  });

  it("refuses password sign-up when confirmation email cannot be sent", async () => {
    const t = createConvexTest(schema);
    vi.stubEnv("EMAIL_DEV_OUTBOX", "");
    expect(await t.query(api.users.emailCode.isAvailable, {})).toBe(false);
    await expect(t.action(api.auth.signIn, {
      provider: "password", params: { email: "nomail@example.test", password, flow: "signUp" },
    })).rejects.toThrow("EMAIL_UNAVAILABLE");
    expect(await t.run((ctx) => ctx.db.query("users").take(1))).toEqual([]);
  });

  it("refuses email-code and password sign-up with EMAIL_UNAVAILABLE when SITE_URL is missing", async () => {
    const t = createConvexTest(schema);
    vi.stubEnv("SITE_URL", "");
    expect(await t.query(api.users.emailCode.isAvailable, {})).toBe(false);
    await expect(t.action(api.auth.signIn, {
      provider: "email-code", params: { email: "nosite@example.test" },
    })).rejects.toThrow("EMAIL_UNAVAILABLE");
    await expect(t.action(api.auth.signIn, {
      provider: "password", params: { email: "nosite@example.test", password, flow: "signUp" },
    })).rejects.toThrow("EMAIL_UNAVAILABLE");
    expect(await t.run((ctx) => ctx.db.query("users").take(1))).toEqual([]);
  });

  it("attaches an email-code sign-in to the existing verified password account", async () => {
    const t = createConvexTest(schema);
    const { subject, user } = await signUpWithPassword(t, "linked@example.test");
    const codeSubject = await signInWithEmailCode(t, "linked@example.test");
    expect(authUserIdOf(codeSubject)).toBe(authUserIdOf(subject));
    const same = await client(t, codeSubject).mutation(api.users.mutations.ensureCurrentUser, {});
    expect(same._id).toBe(user._id);
    expect(await t.run((ctx) => ctx.db.query("countryUsers").take(5))).toHaveLength(1);
    // The temporary identity of the email-code method was removed.
    expect(await t.run((ctx) => ctx.db.query("users").take(5))).toHaveLength(1);
    expect(await client(t, codeSubject).query(api.users.queries.getCurrentUser, {})).toMatchObject({ _id: user._id });
  });

  it("attaches a later password sign-up to an account first opened by email code", async () => {
    const t = createConvexTest(schema);
    const codeSubject = await signInWithEmailCode(t, "code-first@example.test");
    const first = await client(t, codeSubject).mutation(api.users.mutations.ensureCurrentUser, {});
    nextMinute();
    const { user } = await signUpWithPassword(t, "code-first@example.test");
    expect(user._id).toBe(first._id);
  });

  it("never links an unverified legacy password account by email alone", async () => {
    const t = createConvexTest(schema);
    const legacy = await legacyUnverifiedAccount(t, "squatted@example.test");
    const codeSubject = await signInWithEmailCode(t, "squatted@example.test");
    expect(authUserIdOf(codeSubject)).not.toBe(legacy.userId);
    const fresh = await client(t, codeSubject).mutation(api.users.mutations.ensureCurrentUser, {});
    expect(fresh._id).not.toBe(legacy.user._id);
  });

  it("asks a legacy unverified password account to confirm its email before signing in", async () => {
    const t = createConvexTest(schema);
    const email = "legacy-password@example.test";
    const { userId } = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", { email });
      return { userId };
    });
    // Create a real hashed password credential through a throwaway sign-up,
    // then move it to the legacy user and drop its verification.
    await t.action(api.auth.signIn, { provider: "password", params: { email, password, flow: "signUp" } });
    await t.run(async (ctx) => {
      const account = await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", email)).unique();
      if (!account) throw new Error("No password account.");
      await ctx.db.delete("users", account.userId);
      await ctx.db.patch("authAccounts", account._id, { userId, emailVerified: undefined });
    });

    nextMinute();
    const pending = await t.action(api.auth.signIn, { provider: "password", params: { email, password, flow: "signIn" } });
    expectNoSession(pending);
    const code = await latestCode(t, email);
    const signedIn = await t.action(api.auth.signIn, { provider: "password", params: { email, code, flow: "email-verification" } });
    expect(authUserIdOf(subjectOf(signedIn))).toBe(userId);
  });

  it("resets a forgotten password with an email code and ends other sessions", async () => {
    const t = createConvexTest(schema);
    const email = "forgot@example.test";
    const { subject, user } = await signUpWithPassword(t, email);
    nextMinute();
    expectNoSession(await t.action(api.auth.signIn, { provider: "password", params: { email, flow: "reset" } }));
    const code = await latestCode(t, email);
    const newPassword = "another-long-passphrase";
    await expect(t.action(api.auth.signIn, {
      provider: "password", params: { email, code, newPassword: "short", flow: "reset-verification" },
    })).rejects.toThrow("INVALID_PASSWORD");
    const reset = await t.action(api.auth.signIn, {
      provider: "password", params: { email, code, newPassword, flow: "reset-verification" },
    });
    expect(authUserIdOf(subjectOf(reset))).toBe(authUserIdOf(subject));
    expect((await client(t, subjectOf(reset)).query(api.users.queries.getCurrentUser, {}))?._id).toBe(user._id);

    await expect(t.action(api.auth.signIn, { provider: "password", params: { email, password, flow: "signIn" } }))
      .rejects.toThrow();
    const withNew = await t.action(api.auth.signIn, { provider: "password", params: { email, password: newPassword, flow: "signIn" } });
    expect(authUserIdOf(subjectOf(withNew))).toBe(authUserIdOf(subject));
  });

  it("keeps a suspended password account suspended when it signs in by email code", async () => {
    const t = createConvexTest(schema);
    const { user } = await signUpWithPassword(t, "suspended@example.test");
    await suspend(t, user._id);
    const codeSubject = await signInWithEmailCode(t, "suspended@example.test");
    const session = client(t, codeSubject);
    await expect(session.mutation(api.users.mutations.ensureCurrentUser, {})).rejects.toThrow("ACCOUNT_SUSPENDED");
    expect(await session.query(api.users.queries.getCurrentUser, {})).toMatchObject({ _id: user._id, status: "suspended" });
    await expect(session.mutation(api.professionals.selfService.createMyProfessionalProfile, {
      slug: "fresh-start", displayName: "Fresh start",
    })).rejects.toThrow("ACCOUNT_SUSPENDED");
    expect(await t.run((ctx) => ctx.db.query("countryUsers").take(5))).toHaveLength(1);
  });

  it("keeps a suspended legacy account suspended even when it cannot be linked", async () => {
    const t = createConvexTest(schema);
    const legacy = await legacyUnverifiedAccount(t, "legacy-suspended@example.test");
    await suspend(t, legacy.user._id);
    const session = client(t, await signInWithEmailCode(t, "legacy-suspended@example.test"));
    await expect(session.mutation(api.users.mutations.ensureCurrentUser, {})).rejects.toThrow("ACCOUNT_SUSPENDED");
    expect(await session.query(api.users.queries.getCurrentUser, {})).toMatchObject({ status: "suspended" });
    expect(await t.run((ctx) => ctx.db.query("countryUsers").take(5))).toHaveLength(1);
  });

  it("records outbox mail only when the development outbox is enabled", async () => {
    const t = createConvexTest(schema);
    vi.stubEnv("RESEND_API_KEY", "a-real-key");
    await expect(t.mutation(internal.users.devEmailOutbox.record, {
      to: "x@example.test", subject: "s", text: "t", idempotencyKey: "k",
    })).rejects.toThrow("disabled");
  });
});

describe("Google sign-in identity", () => {
  const google = (t: TestBackend, email: string, emailVerified = true) =>
    t.run((ctx) => resolveOAuthIdentity(ctx, null, { email, emailVerified, name: "Nadia" }));

  it("joins the confirmed account that already owns the address", async () => {
    const t = createConvexTest(schema);
    const { subject } = await signUpWithPassword(t, "nadia@example.test");

    expect(await google(t, "nadia@example.test")).toBe(authUserIdOf(subject));
    expect(await t.run((ctx) => ctx.db.query("users").take(10))).toHaveLength(1);
  });

  it("never joins an account whose address was never confirmed", async () => {
    const t = createConvexTest(schema);
    const { userId } = await legacyUnverifiedAccount(t, "old@example.test");

    expect(await google(t, "old@example.test")).not.toBe(userId);
  });

  it("refuses an address Google has not verified", async () => {
    const t = createConvexTest(schema);

    await expect(google(t, "unverified@example.test", false)).rejects.toThrow("EMAIL_NOT_VERIFIED");
    expect(await t.run((ctx) => ctx.db.query("users").take(1))).toHaveLength(0);
  });
});

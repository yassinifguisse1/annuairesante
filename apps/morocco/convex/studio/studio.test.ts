import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import schema from "../schema";
import { createConvexTest } from "../step11.test-harness";
import { requireStudioPermission } from "./helpers";
import type { StudioPermissionKey } from "./catalog";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

afterEach(() => {
  vi.unstubAllEnvs();
});

async function createAuthenticatedCountryUser(t: TestBackend, email: string) {
  const authUserId = await t.run(async (ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|test-session`,
    tokenIdentifier: `${issuer}|${authUserId}|test-session`,
  });
  const countryUser = await authenticated.mutation(
    api.users.mutations.ensureCurrentUser,
    {},
  );
  return { authenticated, authSubject: `${issuer}|${authUserId}`, countryUser };
}

async function bootstrapStudioOwner(t: TestBackend, email = "internal-owner@example.ma") {
  const owner = await createAuthenticatedCountryUser(t, email);
  vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", owner.authSubject);
  await t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, {
    authSubject: owner.authSubject,
  });
  return owner;
}

async function addInternalMembership(
  t: TestBackend,
  countryUserId: Awaited<ReturnType<typeof createAuthenticatedCountryUser>>["countryUser"]["_id"],
  permissionKeys: StudioPermissionKey[],
  status: "active" | "suspended" = "active",
) {
  return await t.run(async (ctx) => {
    const now = Date.now();
    const memberId = await ctx.db.insert("internalTeamMembers", {
      countryUserId, status, provisionedVia: "trusted_bootstrap", createdAt: now, updatedAt: now,
    });
    for (const permissionKey of permissionKeys) {
      await ctx.db.insert("internalTeamPermissions", { memberId, permissionKey, createdAt: now });
    }
    return memberId;
  });
}

describe("Internal Editorial Studio security boundary", () => {
  it("denies anonymous callers (no membership)", async () => {
    const t = createConvexTest(schema);
    const access = await t.query(api.studio.queries.getMyStudioAccess, {});
    expect(access).toEqual({ isMember: false, permissionKeys: [] });
  });

  it("denies an authenticated visitor who is not an internal member", async () => {
    const t = createConvexTest(schema);
    const visitor = await createAuthenticatedCountryUser(t, "visitor@example.ma");
    const access = await visitor.authenticated.query(
      api.studio.queries.getMyStudioAccess,
      {},
    );
    expect(access.isMember).toBe(false);
    expect(access.permissionKeys).toEqual([]);
  });

  it("denies a Platform Owner who has no internal membership", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const owner = await createAuthenticatedCountryUser(t, "owner@example.ma");
    vi.stubEnv("EXPECTED_INITIAL_OWNER_AUTH_SUBJECT", owner.authSubject);
    await t.mutation(internal.authorization.admin.bootstrapPlatformOwner, {
      authSubject: owner.authSubject,
    });

    // The bootstrapped platform owner has full admin authority...
    const authorization = await owner.authenticated.query(
      api.authorization.queries.getMyAuthorization,
      {},
    );
    expect(authorization.roleKeys).toContain("platform_owner");

    // ...but no Studio access whatsoever.
    const access = await owner.authenticated.query(
      api.studio.queries.getMyStudioAccess,
      {},
    );
    expect(access).toEqual({ isMember: false, permissionKeys: [] });
  });

  it("grants the bootstrapped internal owner all three editorial capabilities", async () => {
    const t = createConvexTest(schema);
    const owner = await bootstrapStudioOwner(t);
    const access = await owner.authenticated.query(
      api.studio.queries.getMyStudioAccess,
      {},
    );
    expect(access.isMember).toBe(true);
    expect(access.permissionKeys).toEqual([
      "editorial.manage",
      "editorial.publish",
      "editorial.read",
    ]);
  });

  it("reflects a limited editor who can manage but not publish", async () => {
    const t = createConvexTest(schema);
    await bootstrapStudioOwner(t);
    const editor = await createAuthenticatedCountryUser(t, "editor@example.ma");
    await t.run(async (ctx) => {
      const now = Date.now();
      const memberId = await ctx.db.insert("internalTeamMembers", {
        countryUserId: editor.countryUser._id,
        status: "active",
        provisionedVia: "trusted_bootstrap",
        createdAt: now,
        updatedAt: now,
      });
      for (const permissionKey of ["editorial.read", "editorial.manage"] as const) {
        await ctx.db.insert("internalTeamPermissions", {
          memberId,
          permissionKey,
          createdAt: now,
        });
      }
    });
    const access = await editor.authenticated.query(
      api.studio.queries.getMyStudioAccess,
      {},
    );
    expect(access.isMember).toBe(true);
    expect(access.permissionKeys).toEqual(["editorial.manage", "editorial.read"]);
    expect(access.permissionKeys).not.toContain("editorial.publish");
  });

  it("denies a suspended internal member", async () => {
    const t = createConvexTest(schema);
    await bootstrapStudioOwner(t);
    const suspended = await createAuthenticatedCountryUser(t, "suspended@example.ma");
    await t.run(async (ctx) => {
      const now = Date.now();
      const memberId = await ctx.db.insert("internalTeamMembers", {
        countryUserId: suspended.countryUser._id,
        status: "suspended",
        provisionedVia: "trusted_bootstrap",
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("internalTeamPermissions", {
        memberId,
        permissionKey: "editorial.read",
        createdAt: now,
      });
    });
    const access = await suspended.authenticated.query(
      api.studio.queries.getMyStudioAccess,
      {},
    );
    expect(access.isMember).toBe(false);
  });

  it("refuses bootstrap when not configured, on subject mismatch, and once seeded", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(t, "internal@example.ma");

    // Not configured, irrespective of the developer machine environment.
    vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", "");
    await expect(
      t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, {
        authSubject: owner.authSubject,
      }),
    ).rejects.toThrow();

    // Subject mismatch
    vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", "https://test.convex.local|someone-else");
    await expect(
      t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, {
        authSubject: owner.authSubject,
      }),
    ).rejects.toThrow();

    // Correct subject succeeds
    vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", owner.authSubject);
    await t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, {
      authSubject: owner.authSubject,
    });

    // Second bootstrap refused
    await expect(
      t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, {
        authSubject: owner.authSubject,
      }),
    ).rejects.toThrow();
  });

  it("keeps Studio capabilities out of the admin permission catalog", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const seededPermissions = await t.run(async (ctx) =>
      ctx.db.query("permissions").collect(),
    );
    const keys = seededPermissions.map((permission) => permission.key);
    expect(keys).not.toContain("editorial.read");
    expect(keys).not.toContain("editorial.manage");
    expect(keys).not.toContain("editorial.publish");
  });
  it("denies an active Provider member without internal membership", async () => {
    const t = createConvexTest(schema);
    const provider = await createAuthenticatedCountryUser(t, "provider@example.ma");
    await t.run(async (ctx) => {
      const now = Date.now();
      const professionalId = await ctx.db.insert("professionals", {
        slug: "studio-test-provider", displayName: "Provider", profileStatus: "draft",
        verificationStatus: "unverified", updatedAt: now,
      });
      await ctx.db.insert("professionalMembers", {
        professionalId, countryUserId: provider.countryUser._id,
        role: "owner", status: "active", updatedAt: now,
      });
    });
    expect(await provider.authenticated.query(api.studio.queries.getMyStudioAccess, {}))
      .toEqual({ isMember: false, permissionKeys: [] });
  });

  it("denies a Country Admin without internal membership", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const admin = await createAuthenticatedCountryUser(t, "admin@example.ma");
    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_admin")).unique();
      if (role === null) throw new Error("Country Admin role was not seeded");
      await ctx.db.insert("roleAssignments", { countryUserId: admin.countryUser._id, roleId: role._id, createdAt: Date.now() });
    });
    expect((await admin.authenticated.query(api.authorization.queries.getMyAuthorization, {})).roleKeys)
      .toContain("country_admin");
    expect(await admin.authenticated.query(api.studio.queries.getMyStudioAccess, {}))
      .toEqual({ isMember: false, permissionKeys: [] });
  });

  it("requires read separately from manage and publish", async () => {
    const t = createConvexTest(schema);
    const editor = await createAuthenticatedCountryUser(t, "no-read@example.ma");
    await addInternalMembership(t, editor.countryUser._id, ["editorial.manage", "editorial.publish"]);
    expect(await editor.authenticated.query(api.studio.queries.getMyStudioAccess, {}))
      .toEqual({ isMember: true, permissionKeys: ["editorial.manage", "editorial.publish"] });
    await expect(editor.authenticated.run(async (ctx) => requireStudioPermission(ctx, "editorial.read")))
      .rejects.toThrow("editorial.read");
  });

  it("allows an active internal reader at the backend capability boundary", async () => {
    const t = createConvexTest(schema);
    const reader = await createAuthenticatedCountryUser(t, "reader@example.ma");
    const memberId = await addInternalMembership(t, reader.countryUser._id, ["editorial.read"]);
    const access = await reader.authenticated.run(async (ctx) => requireStudioPermission(ctx, "editorial.read"));
    expect(access.member._id).toBe(memberId);
    expect(access.permissionKeys).toEqual(["editorial.read"]);
    await expect(reader.authenticated.run(async (ctx) => requireStudioPermission(ctx, "editorial.manage"))).rejects.toThrow();
    await expect(reader.authenticated.run(async (ctx) => requireStudioPermission(ctx, "editorial.publish"))).rejects.toThrow();
  });

  it.each(["suspended", "disabled"] as const)("denies a %s Country User even with active internal membership", async (status) => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, `inactive-${status}@example.ma`);
    await addInternalMembership(t, user.countryUser._id, ["editorial.read", "editorial.manage", "editorial.publish"]);
    await t.run(async (ctx) => ctx.db.patch(user.countryUser._id, { status }));
    expect(await user.authenticated.query(api.studio.queries.getMyStudioAccess, {}))
      .toEqual({ isMember: false, permissionKeys: [] });
    await expect(user.authenticated.run(async (ctx) => requireStudioPermission(ctx, "editorial.read"))).rejects.toThrow();
  });

  it.each(["editorial.manage", "editorial.publish"] as const)("does not let %s bypass active membership", async (permission) => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, `no-member-${permission}@example.ma`);
    await expect(user.authenticated.run(async (ctx) => requireStudioPermission(ctx, permission))).rejects.toThrow();
    await addInternalMembership(t, user.countryUser._id, [permission], "suspended");
    await expect(user.authenticated.run(async (ctx) => requireStudioPermission(ctx, permission))).rejects.toThrow();
    expect(await user.authenticated.query(api.studio.queries.getMyStudioAccess, {}))
      .toEqual({ isMember: false, permissionKeys: [] });
  });

  it("refuses to bootstrap again after every member is suspended", async () => {
    const t = createConvexTest(schema);
    const owner = await bootstrapStudioOwner(t);
    await t.run(async (ctx) => {
      const member = await ctx.db.query("internalTeamMembers").withIndex("by_country_user", (q) => q.eq("countryUserId", owner.countryUser._id)).unique();
      if (member === null) throw new Error("Owner membership was not created");
      await ctx.db.patch(member._id, { status: "suspended" });
    });
    await expect(t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, { authSubject: owner.authSubject }))
      .rejects.toThrow("already");
    const replacement = await createAuthenticatedCountryUser(t, "replacement@example.ma");
    vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", replacement.authSubject);
    await expect(t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, { authSubject: replacement.authSubject }))
      .rejects.toThrow("already");
    expect(await t.run(async (ctx) => ctx.db.query("internalTeamMembers").take(2))).toHaveLength(1);
  });

  it("refuses to bootstrap an inactive Country User", async () => {
    const t = createConvexTest(schema);
    const target = await createAuthenticatedCountryUser(t, "inactive-bootstrap@example.ma");
    vi.stubEnv("STUDIO_BOOTSTRAP_AUTH_SUBJECT", target.authSubject);
    await t.run(async (ctx) => ctx.db.patch(target.countryUser._id, { status: "disabled" }));
    await expect(t.mutation(internal.studio.bootstrap.bootstrapInternalStudioOwner, { authSubject: target.authSubject })).rejects.toThrow();
    expect(await t.run(async (ctx) => ctx.db.query("internalTeamMembers").take(1))).toHaveLength(0);
  });

});

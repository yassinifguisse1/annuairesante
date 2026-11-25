/// <reference types="vite/client" />

import type { FunctionReturnType } from "convex/server";
import { describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import type { LeadProviderRef, LeadStatus } from "./validators";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const PAGE = { numItems: 10, cursor: null };

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(
    api.users.mutations.ensureCurrentUser,
    {},
  );
  return { authenticated, countryUser };
}

async function assignRole(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  roleKey: RoleKey,
) {
  await t.run(async (ctx) => {
    const role = await ctx.db
      .query("roles")
      .withIndex("by_key", (index) => index.eq("key", roleKey))
      .unique();
    if (role === null) throw new Error("Missing role " + roleKey);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function createAdmin(t: TestBackend, email: string) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const admin = await createUser(t, email);
  await assignRole(t, admin.countryUser._id, "country_admin");
  return admin;
}

function createProfessional(t: TestBackend, slug: string) {
  return t.run((ctx) =>
    ctx.db.insert("professionals", {
      slug,
      displayName: "Dr " + slug,
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
}

function createCompany(t: TestBackend, slug: string) {
  return t.run((ctx) =>
    ctx.db.insert("companies", {
      slug,
      displayName: "Company " + slug,
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
}

function addProfessionalMember(
  t: TestBackend,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
  role: "owner" | "manager",
  status: "active" | "archived" = "active",
) {
  return t.run((ctx) =>
    ctx.db.insert("professionalMembers", {
      professionalId,
      countryUserId,
      role,
      status,
      updatedAt: Date.now(),
    }),
  );
}

function addCompanyMember(
  t: TestBackend,
  companyId: Id<"companies">,
  countryUserId: Id<"countryUsers">,
  role: "owner" | "manager" | "sales" | "staff",
  status: "active" | "archived" = "active",
) {
  return t.run((ctx) =>
    ctx.db.insert("companyMembers", {
      companyId,
      countryUserId,
      role,
      status,
      updatedAt: Date.now(),
    }),
  );
}

function insertProfessionalLead(
  t: TestBackend,
  professionalId: Id<"professionals">,
  overrides: Record<string, unknown> = {},
) {
  const now = Date.now();
  return t.run((ctx) =>
    ctx.db.insert("leads", {
      targetType: "professional",
      professionalId,
      contactName: "Visitor Ahmed",
      message: "I would like an appointment.",
      source: "professional_profile",
      status: "new",
      createdAt: now,
      updatedAt: now,
      ...overrides,
    } as never),
  );
}

function insertCompanyLead(
  t: TestBackend,
  companyId: Id<"companies">,
  overrides: Record<string, unknown> = {},
) {
  const now = Date.now();
  return t.run((ctx) =>
    ctx.db.insert("leads", {
      targetType: "company",
      companyId,
      contactName: "Visitor Sara",
      message: "Do you deliver hospital beds?",
      source: "medical_equipment",
      status: "new",
      createdAt: now,
      updatedAt: now,
      ...overrides,
    } as never),
  );
}

// A raw insert that bypasses TypeScript so the runtime schema validator is what
// accepts or rejects the document shape.
function rawInsertLead(t: TestBackend, doc: Record<string, unknown>) {
  return t.run((ctx) => ctx.db.insert("leads", doc as never));
}

describe("Lead domain invariants", () => {
  it("accepts a valid Professional-target lead", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "target-pro");
    const leadId = await insertProfessionalLead(t, professionalId);
    const lead = await t.run((ctx) => ctx.db.get("leads", leadId));
    expect(lead?.targetType).toBe("professional");
    expect(lead?.status).toBe("new");
  });

  it("accepts a valid Company-target lead", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "target-co");
    const leadId = await insertCompanyLead(t, companyId);
    const lead = await t.run((ctx) => ctx.db.get("leads", leadId));
    expect(lead?.targetType).toBe("company");
  });

  it("rejects a lead carrying both a Professional and Company target", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "both-pro");
    const companyId = await createCompany(t, "both-co");
    const now = Date.now();
    await expect(
      rawInsertLead(t, {
        targetType: "professional",
        professionalId,
        companyId,
        contactName: "X",
        message: "y",
        source: "other",
        status: "new",
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
  });

  it("rejects a lead with no Provider target", async () => {
    const t = createConvexTest(schema);
    const now = Date.now();
    await expect(
      rawInsertLead(t, {
        targetType: "professional",
        contactName: "X",
        message: "y",
        source: "other",
        status: "new",
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
  });

  it("validates every allowed status and rejects arbitrary status", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "status-pro");
    for (const status of [
      "new",
      "contacted",
      "qualified",
      "in_progress",
      "won",
      "lost",
    ]) {
      await expect(
        insertProfessionalLead(t, professionalId, { status }),
      ).resolves.toBeDefined();
    }
    await expect(
      insertProfessionalLead(t, professionalId, { status: "banana" }),
    ).rejects.toThrow();
  });

  it("supports anonymous and authenticated requester models", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "requester-pro");
    const requester = await createUser(t, "requester@example.ma");
    await expect(
      insertProfessionalLead(t, professionalId),
    ).resolves.toBeDefined();
    await expect(
      insertProfessionalLead(t, professionalId, {
        requesterCountryUserId: requester.countryUser._id,
      }),
    ).resolves.toBeDefined();
  });

  it("validates supported sources and rejects arbitrary source", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "source-pro");
    for (const source of [
      "professional_profile",
      "company_profile",
      "professional_directory",
      "company_directory",
      "home_care_service",
      "medical_equipment",
      "city",
      "other",
    ]) {
      await expect(
        insertProfessionalLead(t, professionalId, { source }),
      ).resolves.toBeDefined();
    }
    await expect(
      insertProfessionalLead(t, professionalId, { source: "facebook" }),
    ).rejects.toThrow();
  });
});

describe("Professional lead authorization", () => {
  it("lets an active owner and manager list and read their leads", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "auth-pro");
    const owner = await createUser(t, "pro-owner@example.ma");
    const manager = await createUser(t, "pro-manager@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      owner.countryUser._id,
      "owner",
    );
    await addProfessionalMember(
      t,
      professionalId,
      manager.countryUser._id,
      "manager",
    );
    const leadId = await insertProfessionalLead(t, professionalId);

    for (const member of [owner, manager]) {
      const list = await member.authenticated.query(
        api.leads.queries.listProfessionalLeads,
        { professionalId, locale: "fr", paginationOpts: PAGE },
      );
      expect(list.page).toHaveLength(1);
      const detail = await member.authenticated.query(
        api.leads.queries.getProfessionalLead,
        { professionalId, leadId, locale: "fr" },
      );
      expect(detail.id).toBe(leadId);
    }
  });

  it("denies unrelated visitors, other Providers, and admins without membership", async () => {
    const t = createConvexTest(schema);
    const professionalA = await createProfessional(t, "iso-pro-a");
    const professionalB = await createProfessional(t, "iso-pro-b");
    const companyId = await createCompany(t, "iso-co");
    await insertProfessionalLead(t, professionalA);

    const visitor = await createUser(t, "visitor@example.ma");
    const proBOwner = await createUser(t, "prob-owner@example.ma");
    await addProfessionalMember(
      t,
      professionalB,
      proBOwner.countryUser._id,
      "owner",
    );
    const coOwner = await createUser(t, "co-owner@example.ma");
    await addCompanyMember(t, companyId, coOwner.countryUser._id, "owner");
    const admin = await createAdmin(t, "admin-nomember@example.ma");

    for (const caller of [visitor, proBOwner, coOwner, admin]) {
      await expect(
        caller.authenticated.query(api.leads.queries.listProfessionalLeads, {
          professionalId: professionalA,
          locale: "fr",
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow("access");
    }
    // Anonymous is rejected at authentication.
    await expect(
      t.query(api.leads.queries.listProfessionalLeads, {
        professionalId: professionalA,
        locale: "fr",
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow("Authentication is required");
  });

  it("denies inactive and archived memberships", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "inactive-pro");
    const archived = await createUser(t, "archived-pro@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      archived.countryUser._id,
      "owner",
      "archived",
    );
    await insertProfessionalLead(t, professionalId);
    await expect(
      archived.authenticated.query(api.leads.queries.listProfessionalLeads, {
        professionalId,
        locale: "fr",
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow("access");
  });

  it("keeps membership authoritative for an owner who is also an admin", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "owner-admin-pro");
    const admin = await createAdmin(t, "owner-admin@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      admin.countryUser._id,
      "owner",
    );
    const leadId = await insertProfessionalLead(t, professionalId);
    const detail = await admin.authenticated.query(
      api.leads.queries.getProfessionalLead,
      { professionalId, leadId, locale: "fr" },
    );
    expect(detail.id).toBe(leadId);
  });
});

describe("Company lead authorization", () => {
  it("lets an active owner and manager list and read their leads", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "auth-co");
    const owner = await createUser(t, "co-owner2@example.ma");
    const manager = await createUser(t, "co-manager@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, manager.countryUser._id, "manager");
    const leadId = await insertCompanyLead(t, companyId);

    for (const member of [owner, manager]) {
      const list = await member.authenticated.query(
        api.leads.queries.listCompanyLeads,
        { companyId, locale: "fr", paginationOpts: PAGE },
      );
      expect(list.page).toHaveLength(1);
      const detail = await member.authenticated.query(
        api.leads.queries.getCompanyLead,
        { companyId, leadId, locale: "fr" },
      );
      expect(detail.id).toBe(leadId);
    }
  });

  it("denies sales and staff access to the Company inbox", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "roles-co");
    const sales = await createUser(t, "co-sales@example.ma");
    const staff = await createUser(t, "co-staff@example.ma");
    await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    await insertCompanyLead(t, companyId);

    for (const member of [sales, staff]) {
      await expect(
        member.authenticated.query(api.leads.queries.listCompanyLeads, {
          companyId,
          locale: "fr",
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow("access");
    }
  });

  it("denies other companies, professionals, archived membership, and admins", async () => {
    const t = createConvexTest(schema);
    const companyA = await createCompany(t, "iso-co-a");
    const companyB = await createCompany(t, "iso-co-b");
    const professionalId = await createProfessional(t, "iso-pro-2");
    await insertCompanyLead(t, companyA);

    const coBOwner = await createUser(t, "cob-owner@example.ma");
    await addCompanyMember(t, companyB, coBOwner.countryUser._id, "owner");
    const proOwner = await createUser(t, "pro-owner2@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      proOwner.countryUser._id,
      "owner",
    );
    const archived = await createUser(t, "co-archived@example.ma");
    await addCompanyMember(
      t,
      companyA,
      archived.countryUser._id,
      "owner",
      "archived",
    );
    const admin = await createAdmin(t, "co-admin-nomember@example.ma");

    for (const caller of [coBOwner, proOwner, archived, admin]) {
      await expect(
        caller.authenticated.query(api.leads.queries.listCompanyLeads, {
          companyId: companyA,
          locale: "fr",
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow("access");
    }
  });
});

describe("Lead IDOR protection", () => {
  it("blocks cross-provider and cross-API lead detail reads", async () => {
    const t = createConvexTest(schema);
    const professionalA = await createProfessional(t, "idor-pro-a");
    const professionalB = await createProfessional(t, "idor-pro-b");
    const companyId = await createCompany(t, "idor-co");

    const proAOwner = await createUser(t, "idor-proa@example.ma");
    await addProfessionalMember(
      t,
      professionalA,
      proAOwner.countryUser._id,
      "owner",
    );
    const proBOwner = await createUser(t, "idor-prob@example.ma");
    await addProfessionalMember(
      t,
      professionalB,
      proBOwner.countryUser._id,
      "owner",
    );
    const coOwner = await createUser(t, "idor-co@example.ma");
    await addCompanyMember(t, companyId, coOwner.countryUser._id, "owner");

    const proLead = await insertProfessionalLead(t, professionalA);
    const coLead = await insertCompanyLead(t, companyId);

    // Professional B owner cannot read Professional A's lead even with the id.
    await expect(
      proBOwner.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId: professionalB,
        leadId: proLead,
        locale: "fr",
      }),
    ).rejects.toThrow("not found");

    // A Company lead cannot be read through the Professional API.
    await expect(
      coOwner.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId: professionalA,
        leadId: coLead,
        locale: "fr",
      }),
    ).rejects.toThrow("access");

    // A Professional lead cannot be read through the Company API.
    await expect(
      coOwner.authenticated.query(api.leads.queries.getCompanyLead, {
        companyId,
        leadId: proLead,
        locale: "fr",
      }),
    ).rejects.toThrow("not found");

    // Proper owner + wrong lead id shape is a safe not-found (no oracle).
    await expect(
      proAOwner.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId: professionalA,
        leadId: coLead,
        locale: "fr",
      }),
    ).rejects.toThrow("not found");
  });
});

describe("Lead privacy DTO and pagination", () => {
  it("returns only safe operational fields", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "dto-pro");
    const owner = await createUser(t, "dto-owner@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      owner.countryUser._id,
      "owner",
    );
    const requester = await createUser(t, "dto-requester@example.ma");
    const leadId = await insertProfessionalLead(t, professionalId, {
      requesterCountryUserId: requester.countryUser._id,
      contactEmail: "visitor@example.ma",
      contactEmailNormalized: "visitor@example.ma",
      contactPhone: "+212600000000",
      message: "<script>alert('lead')</script>",
    });

    const detail = await owner.authenticated.query(
      api.leads.queries.getProfessionalLead,
      { professionalId, leadId, locale: "fr" },
    );
    expect(new Set(Object.keys(detail))).toEqual(
      new Set([
        "id",
        "targetType",
        "provider",
        "contactName",
        "contactEmail",
        "contactPhone",
        "message",
        "source",
        "sourcePath",
        "context",
        "requesterIsAuthenticated",
        "status",
        "createdAt",
        "updatedAt",
      ]),
    );
    expect(detail.requesterIsAuthenticated).toBe(true);
    expect(detail.message).toBe("<script>alert('lead')</script>");
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("countryUser");
    expect(serialized).not.toContain("contactEmailNormalized");
    expect(serialized).not.toContain(requester.countryUser._id);
  });

  it("paginates a provider's leads without duplicates or cross-provider leakage", async () => {
    const t = createConvexTest(schema);
    const professionalA = await createProfessional(t, "page-pro-a");
    const professionalB = await createProfessional(t, "page-pro-b");
    const owner = await createUser(t, "page-owner@example.ma");
    await addProfessionalMember(
      t,
      professionalA,
      owner.countryUser._id,
      "owner",
    );
    await addProfessionalMember(
      t,
      professionalB,
      owner.countryUser._id,
      "owner",
    );
    for (let index = 0; index < 5; index += 1) {
      await insertProfessionalLead(t, professionalA, {
        createdAt: Date.now() + index,
        contactName: `A-${index}`,
      });
      await insertProfessionalLead(t, professionalB, {
        contactName: `B-${index}`,
      });
    }

    const seen = new Set<string>();
    let cursor: string | null = null;
    let pages = 0;
    for (;;) {
      const result: FunctionReturnType<
        typeof api.leads.queries.listProfessionalLeads
      > = await owner.authenticated.query(
        api.leads.queries.listProfessionalLeads,
        {
          professionalId: professionalA,
          locale: "fr",
          paginationOpts: { numItems: 2, cursor },
        },
      );
      for (const lead of result.page) {
        expect(seen.has(lead.id)).toBe(false);
        seen.add(lead.id);
        expect(lead.provider.slug).toBe("page-pro-a");
        expect(lead.contactName.startsWith("A-")).toBe(true);
      }
      pages += 1;
      if (result.isDone || pages > 10) break;
      cursor = result.continueCursor;
    }
    expect(seen.size).toBe(5);
  });

  it("rejects an out-of-range page size", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "pagesize-pro");
    const owner = await createUser(t, "pagesize-owner@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      owner.countryUser._id,
      "owner",
    );
    await expect(
      owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
        professionalId,
        locale: "fr",
        paginationOpts: { numItems: 200, cursor: null },
      }),
    ).rejects.toThrow("between 1 and 24");
  });

  it("supports status-filtered pagination", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "statusfilter-pro");
    const owner = await createUser(t, "statusfilter-owner@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      owner.countryUser._id,
      "owner",
    );
    await insertProfessionalLead(t, professionalId, { status: "new" });
    await insertProfessionalLead(t, professionalId, { status: "won" });
    await insertProfessionalLead(t, professionalId, { status: "won" });

    const wonLeads = await owner.authenticated.query(
      api.leads.queries.listProfessionalLeads,
      { professionalId, locale: "fr", status: "won", paginationOpts: PAGE },
    );
    expect(wonLeads.page).toHaveLength(2);
    expect(wonLeads.page.every((lead) => lead.status === "won")).toBe(true);
  });
});

describe("Lead workspace route context", () => {
  it("resolves only the active Professional owner or manager context", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "route-context-pro");
    const owner = await createUser(t, "route-context-owner@example.ma");
    const manager = await createUser(t, "route-context-manager@example.ma");
    const unrelated = await createUser(t, "route-context-other@example.ma");
    const admin = await createAdmin(t, "route-context-admin@example.ma");
    await addProfessionalMember(
      t,
      professionalId,
      owner.countryUser._id,
      "owner",
    );
    await addProfessionalMember(
      t,
      professionalId,
      manager.countryUser._id,
      "manager",
    );

    for (const member of [owner, manager]) {
      const context = await member.authenticated.query(
        api.leads.queries.getProfessionalLeadContextBySlug,
        { slug: "route-context-pro" },
      );
      expect(context).toEqual({
        professionalId,
        slug: "route-context-pro",
        displayName: "Dr route-context-pro",
      });
    }
    for (const caller of [unrelated, admin]) {
      expect(
        await caller.authenticated.query(
          api.leads.queries.getProfessionalLeadContextBySlug,
          { slug: "route-context-pro" },
        ),
      ).toBeNull();
    }
    expect(
      await owner.authenticated.query(
        api.leads.queries.getProfessionalLeadContextBySlug,
        { slug: "missing-professional" },
      ),
    ).toBeNull();
  });

  it("resolves Company inbox context only for owners and managers", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "route-context-co");
    const owner = await createUser(t, "route-co-owner@example.ma");
    const manager = await createUser(t, "route-co-manager@example.ma");
    const sales = await createUser(t, "route-co-sales@example.ma");
    const staff = await createUser(t, "route-co-staff@example.ma");
    const admin = await createAdmin(t, "route-co-admin@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, manager.countryUser._id, "manager");
    await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");

    for (const member of [owner, manager]) {
      const context = await member.authenticated.query(
        api.leads.queries.getCompanyLeadContextBySlug,
        { slug: "route-context-co" },
      );
      expect(context).toEqual({
        companyId,
        slug: "route-context-co",
        displayName: "Company route-context-co",
      });
    }
    for (const caller of [sales, staff, admin]) {
      expect(
        await caller.authenticated.query(
          api.leads.queries.getCompanyLeadContextBySlug,
          { slug: "route-context-co" },
        ),
      ).toBeNull();
    }
  });

  it("requires authentication before resolving a missing route slug", async () => {
    const t = createConvexTest(schema);
    await expect(
      t.query(api.leads.queries.getProfessionalLeadContextBySlug, {
        slug: "missing-professional",
      }),
    ).rejects.toThrow("Authentication is required");
  });
});

describe("Company Lead inbox pagination", () => {
  it("keeps Company pages isolated, newest-first, duplicate-free, and status-indexed", async () => {
    const t = createConvexTest(schema);
    const companyA = await createCompany(t, "page-company-a");
    const companyB = await createCompany(t, "page-company-b");
    const owner = await createUser(t, "page-company-owner@example.ma");
    await addCompanyMember(t, companyA, owner.countryUser._id, "owner");
    await addCompanyMember(t, companyB, owner.countryUser._id, "owner");

    for (let index = 0; index < 5; index += 1) {
      await insertCompanyLead(t, companyA, {
        contactName: `Company A ${index}`,
        createdAt: 10_000 + index,
        status: index % 2 === 0 ? "new" : "contacted",
      });
      await insertCompanyLead(t, companyB, {
        contactName: `Company B ${index}`,
        createdAt: 20_000 + index,
      });
    }

    const seen = new Set<string>();
    const names: string[] = [];
    let cursor: string | null = null;
    for (;;) {
      const result: FunctionReturnType<
        typeof api.leads.queries.listCompanyLeads
      > = await owner.authenticated.query(api.leads.queries.listCompanyLeads, {
        companyId: companyA,
        locale: "en",
        paginationOpts: { numItems: 2, cursor },
      });
      for (const lead of result.page) {
        expect(seen.has(lead.id)).toBe(false);
        seen.add(lead.id);
        names.push(lead.contactName);
        expect(lead.provider.slug).toBe("page-company-a");
      }
      if (result.isDone) break;
      cursor = result.continueCursor;
    }
    expect(seen.size).toBe(5);
    expect(names).toEqual([
      "Company A 4",
      "Company A 3",
      "Company A 2",
      "Company A 1",
      "Company A 0",
    ]);

    const newOnly = await owner.authenticated.query(
      api.leads.queries.listCompanyLeads,
      {
        companyId: companyA,
        locale: "en",
        status: "new",
        paginationOpts: PAGE,
      },
    );
    expect(newOnly.page).toHaveLength(3);
    expect(newOnly.page.every((lead) => lead.status === "new")).toBe(true);
  });

  it("returns an empty page for a Company without Leads", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "empty-company-leads");
    const owner = await createUser(t, "empty-company-owner@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const result = await owner.authenticated.query(
      api.leads.queries.listCompanyLeads,
      { companyId, locale: "ar", paginationOpts: PAGE },
    );
    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });
});

describe("Listing Lead overview", () => {
  it("counts calendar months and new leads for each authorized listing without returning lead details", async () => {
    const t = createConvexTest(schema);
    const { authenticated, countryUser } = await createUser(t, "overview-owner@example.com");
    const professionalId = await createProfessional(t, "overview-practice");
    const companyId = await createCompany(t, "overview-company");
    const otherCompanyId = await createCompany(t, "overview-other-company");
    await addProfessionalMember(t, professionalId, countryUser._id, "owner");
    await addCompanyMember(t, companyId, countryUser._id, "manager");

    const monthStart = Date.UTC(2026, 0, 1);
    await Promise.all([
      insertProfessionalLead(t, professionalId, { createdAt: Date.UTC(2025, 6, 31) }),
      insertProfessionalLead(t, professionalId, { createdAt: Date.UTC(2025, 11, 31, 22, 59), status: "won" }),
      insertProfessionalLead(t, professionalId, { createdAt: Date.UTC(2025, 11, 31, 23) }),
      insertCompanyLead(t, companyId, { createdAt: monthStart }),
      insertCompanyLead(t, companyId, { createdAt: Date.UTC(2026, 1, 1), status: "lost" }),
      insertCompanyLead(t, otherCompanyId, { createdAt: monthStart }),
    ]);

    const [professional, company] = await Promise.all([
      authenticated.query(api.leads.queries.getLeadOverview, { provider: { kind: "professional", id: professionalId }, monthStart }),
      authenticated.query(api.leads.queries.getLeadOverview, { provider: { kind: "company", id: companyId }, monthStart }),
    ]);
    expect(professional.months.map(({ count }) => count)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(professional.newLeads).toEqual({ count: 2, capped: false });
    expect(company.months.map(({ count }) => count)).toEqual([0, 0, 0, 0, 0, 1]);
    expect(company.months.at(-1)).toEqual({ count: 1, capped: false, monthStart });
    expect(company.newLeads).toEqual({ count: 1, capped: false });
    expect(JSON.stringify({ professional, company })).not.toContain("Visitor");
    await expect(authenticated.query(api.leads.queries.getLeadOverview, {
      provider: { kind: "company", id: otherCompanyId }, monthStart,
    })).rejects.toThrow("FORBIDDEN");
  });

  it("aligns counts with Casablanca month boundaries when the UTC offset changes", async () => {
    const t = createConvexTest(schema);
    const { authenticated, countryUser } = await createUser(t, "overview-timezone@example.com");
    const companyId = await createCompany(t, "overview-timezone");
    await addCompanyMember(t, companyId, countryUser._id, "owner");

    await Promise.all([
      insertCompanyLead(t, companyId, { createdAt: Date.UTC(2026, 0, 31, 23, 30) }),
      insertCompanyLead(t, companyId, { createdAt: Date.UTC(2026, 1, 28, 23, 30) }),
      insertCompanyLead(t, companyId, { createdAt: Date.UTC(2026, 2, 1) }),
      insertCompanyLead(t, companyId, { createdAt: Date.UTC(2026, 2, 31, 23, 30) }),
    ]);

    const monthStart = Date.UTC(2026, 3, 1);
    const result = await authenticated.query(api.leads.queries.getLeadOverview, {
      provider: { kind: "company", id: companyId },
      monthStart,
    });
    expect(result.months.map(({ count }) => count)).toEqual([0, 0, 0, 2, 1, 1]);
    expect(result.months.at(-1)?.monthStart).toBe(monthStart);
  });

  it("marks counts as a lower bound when a listing exceeds the read limit", async () => {
    const t = createConvexTest(schema);
    const { authenticated, countryUser } = await createUser(t, "overview-capped@example.com");
    const companyId = await createCompany(t, "overview-capped");
    await addCompanyMember(t, companyId, countryUser._id, "owner");
    const monthStart = Date.UTC(2026, 0, 1);
    await t.run(async (ctx) => {
      for (let i = 0; i < 201; i++) {
        await ctx.db.insert("leads", {
          targetType: "company", companyId, status: "new", source: "company_profile",
          contactName: "Example", message: "Example", createdAt: monthStart + i, updatedAt: monthStart + i,
        });
      }
    });

    const overview = await authenticated.query(api.leads.queries.getLeadOverview, {
      provider: { kind: "company", id: companyId }, monthStart,
    });
    expect(overview.newLeads).toEqual({ count: 200, capped: true });
    expect(overview.months.at(-1)).toEqual({ count: 200, capped: true, monthStart });
  });
});

describe("Provider CRM status changes", () => {
  it.each(["professional", "company"] as const)(
    "moves a public %s enquiry through all stages and preserves its audit history",
    async (kind) => {
      const t = createConvexTest(schema);
      const slug = `crm-${kind}`;
      const owner = await createUser(t, "crm-owner@example.ma");
      const manager = await createUser(t, "crm-manager@example.ma");
      const provider: LeadProviderRef = kind === "professional"
        ? { kind, id: await createProfessional(t, slug) }
        : { kind, id: await createCompany(t, slug) };
      if (provider.kind === "professional") {
        await addProfessionalMember(t, provider.id, owner.countryUser._id, "owner");
        await addProfessionalMember(t, provider.id, manager.countryUser._id, "manager");
      } else {
        await addCompanyMember(t, provider.id, owner.countryUser._id, "owner");
        await addCompanyMember(t, provider.id, manager.countryUser._id, "manager");
      }

      await expect(t.mutation(api.leads.mutations.submitPublicLead, {
        targetType: kind,
        slug,
        contactName: "Recherche équipement",
        contactEmail: "enquiry@example.ma",
        message: "Je voudrais connaître vos disponibilités.",
        source: kind === "professional" ? "professional_profile" : "company_profile",
        submissionToken: `crm-enquiry-token-${kind}`,
      })).resolves.toEqual({ status: "received" });

      async function list(status?: LeadStatus) {
        const args = {
          locale: "fr" as const,
          ...(status === undefined ? {} : { status }),
          paginationOpts: PAGE,
        };
        return provider.kind === "professional"
          ? await manager.authenticated.query(api.leads.queries.listProfessionalLeads, {
              ...args, professionalId: provider.id,
            })
          : await manager.authenticated.query(api.leads.queries.listCompanyLeads, {
              ...args, companyId: provider.id,
            });
      }
      const inbox = await list();
      expect(inbox.page).toHaveLength(1);
      const enquiry = inbox.page[0]!;
      expect(enquiry.status).toBe("new");
      const leadId = enquiry.id;
      const stages = [
        "new", "contacted", "qualified", "in_progress", "won", "lost", "new",
      ] as const;
      const expectedEvents = [];
      const start = Date.now() + 1000;
      const clock = vi.spyOn(Date, "now");
      try {
        for (const [index, status] of stages.slice(1).entries()) {
          const actor = index % 2 === 0 ? owner : manager;
          const previousStatus = stages[index]!;
          const createdAt = start + index * 1000;
          clock.mockReturnValue(createdAt);
          const args = { provider, leadId, status, expectedStatus: previousStatus };

          const updated = await actor.authenticated.mutation(
            api.leads.mutations.updateLeadStatus, args,
          );
          expect(updated).toEqual({ status, updatedAt: createdAt });

          // Replaying the same request must neither advance the clock nor append a second event.
          clock.mockReturnValue(createdAt + 25);
          await expect(actor.authenticated.mutation(
            api.leads.mutations.updateLeadStatus, args,
          )).resolves.toEqual(updated);

          expectedEvents.push({
            previousStatus,
            status,
            createdAt,
            actorDisplayName: actor.countryUser.displayName,
            actorCountryUserId: actor.countryUser._id,
          });
          const [stage, previousStage, counts, detail] = await Promise.all([
            list(status),
            list(previousStatus),
            owner.authenticated.query(api.leads.queries.getLeadCounts, { provider }),
            provider.kind === "professional"
              ? manager.authenticated.query(api.leads.queries.getProfessionalLead, {
                  professionalId: provider.id, leadId, locale: "fr",
                })
              : manager.authenticated.query(api.leads.queries.getCompanyLead, {
                  companyId: provider.id, leadId, locale: "fr",
                }),
          ]);
          expect(stage.page).toEqual([{ ...enquiry, status, updatedAt: createdAt }]);
          expect(previousStage.page).toEqual([]);
          expect(counts.counts[status]).toEqual({ count: 1, capped: false });
          expect(counts.counts[previousStatus]).toEqual({ count: 0, capped: false });
          expect(counts.total).toEqual({ count: 1, capped: false });
          expect(detail).toEqual({ ...enquiry, status, updatedAt: createdAt });
        }
      } finally {
        clock.mockRestore();
      }

      await owner.authenticated.mutation(api.users.mutations.updateMyPreferences, {
        displayName: "Renamed Owner",
        preferredLocale: "fr",
      });
      expectedEvents.reverse();
      const raw = await t.run((ctx) => ctx.db.query("leadStatusEvents")
        .withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId))
        .order("desc")
        .take(7));
      expect(raw).toHaveLength(6);
      expect(raw).toMatchObject(expectedEvents);

      const paginationOpts = { numItems: 3, cursor: null };
      const first = await manager.authenticated.query(api.leads.queries.getLeadStatusHistory, {
        provider, leadId, paginationOpts,
      });
      expect(first.isDone).toBe(false);
      const second = await manager.authenticated.query(api.leads.queries.getLeadStatusHistory, {
        provider, leadId, paginationOpts: { ...paginationOpts, cursor: first.continueCursor },
      });
      expect(second.isDone).toBe(true);
      expect([...first.page, ...second.page]).toEqual(expectedEvents.map(
        ({ previousStatus, status, actorDisplayName, createdAt }, index) => ({
          id: raw[index]!._id,
          previousStatus,
          status,
          actorDisplayName,
          createdAt,
        }),
      ));
    },
  );

  it("keeps one transition when two members update the same prior state", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "crm-race");
    const provider = { kind: "professional", id: professionalId } as const;
    const owner = await createUser(t, "crm-race-owner@example.ma");
    const manager = await createUser(t, "crm-race-manager@example.ma");
    await addProfessionalMember(t, professionalId, owner.countryUser._id, "owner");
    await addProfessionalMember(t, professionalId, manager.countryUser._id, "manager");
    const leadId = await insertProfessionalLead(t, professionalId);
    const args = { provider, leadId, expectedStatus: "new" as const };
    const results = await Promise.allSettled([
      owner.authenticated.mutation(api.leads.mutations.updateLeadStatus, {
        ...args, status: "contacted",
      }),
      manager.authenticated.mutation(api.leads.mutations.updateLeadStatus, {
        ...args, status: "qualified",
      }),
    ]);
    const succeeded = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(String(rejected[0]!.reason)).toContain("LEAD_STATUS_CHANGED");

    const history = await manager.authenticated.query(api.leads.queries.getLeadStatusHistory, {
      provider, leadId, paginationOpts: PAGE,
    });
    expect(history.page).toHaveLength(1);
    expect(history.page[0]).toMatchObject({
      previousStatus: "new",
      status: succeeded[0]!.value.status,
      createdAt: succeeded[0]!.value.updatedAt,
    });
    const lead = await t.run((ctx) => ctx.db.get("leads", leadId));
    expect(lead?.status).toBe(succeeded[0]!.value.status);
  });
});

describe("Provider CRM authorization", () => {
  it("rejects anonymous, admin-only, unrelated, inactive, sales, and staff callers", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "crm-auth-company");
    const professionalId = await createProfessional(t, "crm-auth-professional");
    const company = { kind: "company", id: companyId } as const;
    const professional = { kind: "professional", id: professionalId } as const;
    const coLead = await insertCompanyLead(t, companyId);
    const proLead = await insertProfessionalLead(t, professionalId);
    const admin = await createAdmin(t, "crm-admin@example.ma");
    const stranger = await createUser(t, "crm-stranger@example.ma");
    const sales = await createUser(t, "crm-sales@example.ma");
    const staff = await createUser(t, "crm-staff@example.ma");
    const archived = await createUser(t, "crm-archived@example.ma");
    const suspended = await createUser(t, "crm-suspended@example.ma");
    const proOwner = await createUser(t, "crm-pro-owner@example.ma");

    await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    await addCompanyMember(t, companyId, archived.countryUser._id, "owner", "archived");
    await addCompanyMember(t, companyId, suspended.countryUser._id, "manager");
    await addProfessionalMember(t, professionalId, proOwner.countryUser._id, "owner");
    await t.run((ctx) => ctx.db.patch("countryUsers", suspended.countryUser._id, {
      status: "suspended",
    }));

    async function assertDenied(
      caller: Pick<TestBackend, "mutation" | "query">,
      provider: LeadProviderRef,
      leadId: Id<"leads">,
      code: string,
    ) {
      await expect(caller.mutation(api.leads.mutations.updateLeadStatus, {
        provider, leadId, status: "won", expectedStatus: "new",
      })).rejects.toThrow(code);
      await expect(caller.query(api.leads.queries.getLeadStatusHistory, {
        provider, leadId, paginationOpts: PAGE,
      })).rejects.toThrow(code);
      await expect(caller.query(api.leads.queries.getLeadCounts, {
        provider, search: "Visitor",
      })).rejects.toThrow(code);
    }

    for (const caller of [admin, stranger, sales, staff, archived, proOwner]) {
      await assertDenied(caller.authenticated, company, coLead, "FORBIDDEN");
    }
    await assertDenied(admin.authenticated, professional, proLead, "FORBIDDEN");
    await assertDenied(suspended.authenticated, company, coLead, "COUNTRY_USER_INACTIVE");
    await assertDenied(t, company, coLead, "UNAUTHENTICATED");
    expect(await t.run((ctx) => ctx.db.query("leadStatusEvents").take(1))).toEqual([]);
    expect((await t.run((ctx) => ctx.db.get("leads", coLead)))?.status).toBe("new");
    expect((await t.run((ctx) => ctx.db.get("leads", proLead)))?.status).toBe("new");
  });

  it("authorizes an admin by membership and rejects lead IDs from other provider contexts", async () => {
    const t = createConvexTest(schema);
    const owned = await createProfessional(t, "crm-owned");
    const unrelated = await createProfessional(t, "crm-unrelated");
    const company = await createCompany(t, "crm-unrelated-company");
    const adminOwner = await createAdmin(t, "crm-member-admin@example.ma");
    await addProfessionalMember(t, owned, adminOwner.countryUser._id, "owner");
    const provider = { kind: "professional", id: owned } as const;
    const leadIds = [
      await insertProfessionalLead(t, unrelated),
      await insertCompanyLead(t, company),
    ];

    for (const leadId of leadIds) {
      await expect(adminOwner.authenticated.mutation(api.leads.mutations.updateLeadStatus, {
        provider, leadId, status: "won", expectedStatus: "new",
      })).rejects.toThrow("LEAD_NOT_FOUND");
      await expect(adminOwner.authenticated.query(api.leads.queries.getLeadStatusHistory, {
        provider, leadId, paginationOpts: PAGE,
      })).rejects.toThrow("LEAD_NOT_FOUND");
    }

    const leadId = await insertProfessionalLead(t, owned);
    await expect(adminOwner.authenticated.mutation(api.leads.mutations.updateLeadStatus, {
      provider, leadId, status: "won", expectedStatus: "new",
    })).resolves.toMatchObject({ status: "won" });
    const history = await adminOwner.authenticated.query(api.leads.queries.getLeadStatusHistory, {
      provider, leadId, paginationOpts: PAGE,
    });
    expect(history.page).toHaveLength(1);
    expect(history.page[0]?.actorDisplayName).toBe(adminOwner.countryUser.displayName);
  });
});

describe("Provider CRM search and counts", () => {
  it("finds legacy contacts by name with pagination and filters inside each listing", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "crm-search-practice");
    const otherProfessional = await createProfessional(t, "crm-search-other");
    const companyId = await createCompany(t, "crm-search-company");
    const { authenticated, countryUser } = await createUser(t, "crm-search@example.ma");
    await addProfessionalMember(t, professionalId, countryUser._id, "owner");
    await addProfessionalMember(t, otherProfessional, countryUser._id, "owner");
    await addCompanyMember(t, companyId, countryUser._id, "manager");
    const firstId = await insertProfessionalLead(t, professionalId, {
      contactName: "Zohra El Amrani", status: "new",
    });
    const secondId = await insertProfessionalLead(t, professionalId, {
      contactName: "Zohra Alaoui", status: "won",
    });
    await insertProfessionalLead(t, professionalId, { contactName: "Ahmed", status: "lost" });
    await insertProfessionalLead(t, otherProfessional, { contactName: "Zohra Jalil" });
    const companyLead = await insertCompanyLead(t, companyId, {
      contactName: "Zohra El Amrani", status: "qualified",
    });

    const search = "  ZOH  ";
    const searchArgs = { professionalId, locale: "fr" as const, search };
    const pageOne = await authenticated.query(api.leads.queries.listProfessionalLeads, {
      ...searchArgs, paginationOpts: { numItems: 1, cursor: null },
    });
    expect(pageOne.isDone).toBe(false);
    const pageTwo = await authenticated.query(api.leads.queries.listProfessionalLeads, {
      ...searchArgs, paginationOpts: { numItems: 1, cursor: pageOne.continueCursor },
    });
    expect(pageTwo.isDone).toBe(true);
    expect(new Set([...pageOne.page, ...pageTwo.page].map((lead) => lead.id)))
      .toEqual(new Set([firstId, secondId]));

    const matches = await authenticated.query(api.leads.queries.listProfessionalLeads, {
      ...searchArgs, status: "won", paginationOpts: PAGE,
    });
    expect(matches.page.map((lead) => lead.id)).toEqual([secondId]);

    const companyMatches = await authenticated.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "fr", search, status: "qualified", paginationOpts: PAGE,
    });
    expect(companyMatches.page.map((lead) => lead.id)).toEqual([companyLead]);

    const provider = { kind: "professional", id: professionalId } as const;
    const all = await authenticated.query(api.leads.queries.getLeadCounts, { provider });
    expect(all.total).toEqual({ count: 3, capped: false });
    const filtered = await authenticated.query(api.leads.queries.getLeadCounts, { provider, search });
    expect(filtered).toEqual({
      total: { count: 2, capped: false },
      counts: {
        new: { count: 1, capped: false },
        contacted: { count: 0, capped: false },
        qualified: { count: 0, capped: false },
        in_progress: { count: 0, capped: false },
        won: { count: 1, capped: false },
        lost: { count: 0, capped: false },
      },
    });
  });

  it("marks capped statuses and the combined lower bound", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "crm-capped");
    const { authenticated, countryUser } = await createUser(t, "crm-capped@example.ma");
    await addCompanyMember(t, companyId, countryUser._id, "owner");
    await t.run(async (ctx) => {
      for (let index = 0; index < 151; index += 1) {
        await ctx.db.insert("leads", {
          targetType: "company", companyId, status: "new", source: "company_profile",
          contactName: "Amina", message: "Enquiry", createdAt: 1000 + index, updatedAt: 1000 + index,
        });
      }
    });
    await insertCompanyLead(t, companyId, { status: "contacted" });

    const counts = await authenticated.query(api.leads.queries.getLeadCounts, {
      provider: { kind: "company", id: companyId },
    });
    expect(counts.counts.new).toEqual({ count: 150, capped: true });
    expect(counts.counts.contacted).toEqual({ count: 1, capped: false });
    expect(counts.total).toEqual({ count: 151, capped: true });
  });
});

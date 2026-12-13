/// <reference types="vite/client" />

import type { FunctionReturnType } from "convex/server";
import { describe, expect, it, vi } from "vitest";

import { leadCalendarDate, leadFollowUpTiming, leadLocalDateTime, parseLeadLocalDateTime } from "../../lib/lead-calendar";
import { api, internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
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
  role: Doc<"companyMembers">["role"],
  status: Doc<"companyMembers">["status"] = "active",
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
      "manual_phone",
      "manual_walk_in",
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

  it("denies an admin even when a leftover owner membership exists", async () => {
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
    await expect(
      admin.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId,
        leadId,
        locale: "fr",
      }),
    ).rejects.toThrow("access");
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

  it("limits Sales to their assigned leads and denies Staff access to the Company inbox", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "roles-co");
    const sales = await createUser(t, "co-sales@example.ma");
    const staff = await createUser(t, "co-staff@example.ma");
    await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    await insertCompanyLead(t, companyId);

    const args = { companyId, locale: "fr", paginationOpts: PAGE } as const;
    expect((await sales.authenticated.query(api.leads.queries.listCompanyLeads, args)).page).toEqual([]);
    await expect(staff.authenticated.query(api.leads.queries.listCompanyLeads, args))
      .rejects.toThrow("FORBIDDEN");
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
        "spam",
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
        // Owner and manager both work Leads, so assignment is offered.
        canAssign: true,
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

  it("resolves Company inbox context with assignment capabilities for authorized members", async () => {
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

    for (const member of [owner, manager, sales]) {
      const context = await member.authenticated.query(
        api.leads.queries.getCompanyLeadContextBySlug,
        { slug: "route-context-co" },
      );
      expect(context).toEqual({
        companyId,
        slug: "route-context-co",
        displayName: "Company route-context-co",
        canAssign: member !== sales,
      });
    }
    for (const caller of [staff, admin]) {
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

it("preserves Lead history, notes, and follow-ups from before the CRM upgrade", async () => {
  const t = createConvexTest(schema);
  const professionalId = await createProfessional(t, "legacy-crm");
  const owner = await createUser(t, "legacy-owner@example.ma");
  const countryUserId = owner.countryUser._id;
  await addProfessionalMember(t, professionalId, countryUserId, "owner");
  const leadId = await insertProfessionalLead(t, professionalId, { status: "contacted" });
  const provider = { kind: "professional", id: professionalId } as const;
  const scope = { provider, leadId };
  const createdAt = Date.parse("2025-01-10T12:00:00Z");
  const updatedAt = createdAt + 1000;
  const dueAt = Date.parse("2025-01-10T23:30:00Z");
  const legacyScope = { targetType: "professional", professionalId, leadId, createdAt } as const;
  const { historyId, noteId, scheduledId, completedId, cancelledId } = await t.run(async (ctx) => {
    const historyId = await ctx.db.insert("leadStatusEvents", {
      ...legacyScope, fromStatus: "new", toStatus: "contacted", actorCountryUserId: countryUserId,
    });
    const noteId = await ctx.db.insert("leadNotes", {
      ...legacyScope, content: "Legacy note", createdByCountryUserId: countryUserId, updatedAt,
    });
    const followUp = { ...legacyScope, dueAt, createdByCountryUserId: countryUserId, updatedAt };
    const scheduledId = await ctx.db.insert("leadFollowUps", {
      ...followUp, status: "scheduled", description: "Legacy follow-up",
    });
    const completedId = await ctx.db.insert("leadFollowUps", {
      ...followUp, status: "completed", completedAt: updatedAt,
    });
    const cancelledId = await ctx.db.insert("leadFollowUps", {
      ...followUp, status: "cancelled", cancelledAt: updatedAt,
    });
    return { historyId, noteId, scheduledId, completedId, cancelledId };
  });
  const pageScope = { ...scope, paginationOpts: PAGE };
  const readNotes = () => owner.authenticated.query(api.leads.notes.listLeadNotes, pageScope);
  const history = await owner.authenticated.query(api.leads.queries.getLeadStatusHistory, pageScope);
  expect(history.page).toEqual([{
    id: historyId, previousStatus: "new", status: "contacted",
    actorDisplayName: owner.countryUser.displayName, createdAt,
  }]);
  expect((await readNotes()).page).toEqual([{
    id: noteId, body: "Legacy note", authorDisplayName: owner.countryUser.displayName,
    createdAt, updatedAt, revision: 1, canEdit: true, canDelete: true,
  }]);
  await owner.authenticated.mutation(api.leads.notes.updateLeadNote, {
    ...scope, noteId, expectedRevision: 1, body: "Updated note",
  });
  expect((await readNotes()).page[0]).toMatchObject({ id: noteId, body: "Updated note", createdAt, revision: 2 });

  const migrate = () => t.mutation(internal.leads.followUps.migrateLegacyLeadFollowUps, { cursor: null });
  expect(await migrate()).toMatchObject({ count: 2, isDone: true });
  expect(await migrate()).toMatchObject({ count: 0, isDone: true });
  const readFollowUps = (completed: boolean) =>
    owner.authenticated.query(api.leads.followUps.listLeadFollowUps, { ...pageScope, completed });
  expect((await readFollowUps(false)).page).toEqual([{
    id: scheduledId, dueDate: "2025-01-11", dueAt, completedAt: null, revision: 1, description: "Legacy follow-up",
  }]);
  expect((await readFollowUps(true)).page).toEqual([{
    id: completedId, dueDate: "2025-01-11", dueAt, completedAt: updatedAt, revision: 1,
  }]);
  await owner.authenticated.mutation(api.leads.followUps.rescheduleLeadFollowUp, {
    ...scope, followUpId: scheduledId, dueDate: "2026-11-26", expectedRevision: 1,
  });
  expect((await readFollowUps(false)).page[0]).toMatchObject({
    id: scheduledId, dueDate: "2026-11-26", description: "Legacy follow-up", revision: 2,
  });
  expect(await t.run((ctx) => ctx.db.get("leadFollowUps", cancelledId))).toMatchObject({
    status: "cancelled", cancelledAt: updatedAt,
  });

  // A row rescheduled back to its original calendar day before the index backfill.
  await t.run((ctx) => ctx.db.patch("leadFollowUps", scheduledId, {
    dueDate: "2025-01-11", dueAt: undefined, scheduleAt: undefined, revision: 3,
  }));
  expect(await migrate()).toMatchObject({ count: 1, isDone: true });
  expect((await readFollowUps(false)).page[0]).not.toHaveProperty("dueAt");
  const reminders = await owner.authenticated.query(api.leads.followUps.getProviderFollowUps, {
    provider, now: Date.parse("2025-01-11T12:00:00Z"),
  });
  expect(reminders.upcoming.items).toMatchObject([{ id: scheduledId }]);
  expect(reminders.overdue.items).toEqual([]);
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
  it("rejects anonymous, admin-only, unrelated, inactive, and Staff callers", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "crm-auth-company");
    const professionalId = await createProfessional(t, "crm-auth-professional");
    const company = { kind: "company", id: companyId } as const;
    const professional = { kind: "professional", id: professionalId } as const;
    const coLead = await insertCompanyLead(t, companyId);
    const proLead = await insertProfessionalLead(t, professionalId);
    const admin = await createAdmin(t, "crm-admin@example.ma");
    const stranger = await createUser(t, "crm-stranger@example.ma");
    const staff = await createUser(t, "crm-staff@example.ma");
    const archived = await createUser(t, "crm-archived@example.ma");
    const suspended = await createUser(t, "crm-suspended@example.ma");
    const proOwner = await createUser(t, "crm-pro-owner@example.ma");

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

    for (const caller of [admin, stranger, staff, archived, proOwner]) {
      await assertDenied(caller.authenticated, company, coLead, "FORBIDDEN");
    }
    await assertDenied(admin.authenticated, professional, proLead, "FORBIDDEN");
    await assertDenied(suspended.authenticated, company, coLead, "ACCOUNT_SUSPENDED");
    await assertDenied(t, company, coLead, "UNAUTHENTICATED");
    expect(await t.run((ctx) => ctx.db.query("leadStatusEvents").take(1))).toEqual([]);
    expect((await t.run((ctx) => ctx.db.get("leads", coLead)))?.status).toBe("new");
    expect((await t.run((ctx) => ctx.db.get("leads", proLead)))?.status).toBe("new");
  });

  it("rejects lead IDs from other provider contexts", async () => {
    const t = createConvexTest(schema);
    const owned = await createProfessional(t, "crm-owned");
    const unrelated = await createProfessional(t, "crm-unrelated");
    const company = await createCompany(t, "crm-unrelated-company");
    const adminOwner = await createUser(t, "crm-member-owner@example.ma");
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
      spam: { count: 0, capped: false },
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

describe("Private Lead Notes", () => {
  it.each(["professional", "company"] as const)(
    "lets an owner and manager share notes on a %s Lead with server timestamps",
    async (kind) => {
      const t = createConvexTest(schema);
      const owner = await createUser(t, "notes-owner@example.ma");
      const manager = await createUser(t, "notes-manager@example.ma");
      const provider: LeadProviderRef = kind === "professional"
        ? { kind, id: await createProfessional(t, "notes-practice") }
        : { kind, id: await createCompany(t, "notes-business") };
      const leadId = provider.kind === "professional"
        ? await insertProfessionalLead(t, provider.id)
        : await insertCompanyLead(t, provider.id);

      for (const [member, role] of [[owner, "owner"], [manager, "manager"]] as const) {
        if (provider.kind === "professional") {
          await addProfessionalMember(t, provider.id, member.countryUser._id, role);
        } else {
          await addCompanyMember(t, provider.id, member.countryUser._id, role);
        }
      }

      const scope = { provider, leadId };
      const list = () => owner.authenticated.query(api.leads.notes.listLeadNotes, {
        ...scope, paginationOpts: PAGE,
      });
      expect((await list()).page).toEqual([]);
      const createdAt = Date.now();
      const updatedAt = createdAt + 1000;
      const clock = vi.spyOn(Date, "now");
      try {
        clock.mockReturnValue(createdAt);
        const noteId = await manager.authenticated.mutation(api.leads.notes.addLeadNote, {
          ...scope,
          body: "  Called back.\r\nShared opening hours.  ",
        });
        const original = {
          id: noteId, body: "Called back.\nShared opening hours.",
          authorDisplayName: manager.countryUser.displayName, createdAt,
          updatedAt: createdAt, revision: 1,
        };
        // The owner sees the manager's note and may delete it, but not edit it (S11).
        expect((await list()).page).toEqual([{ ...original, canEdit: false, canDelete: true }]);
        expect((await manager.authenticated.query(api.leads.notes.listLeadNotes, {
          ...scope, paginationOpts: PAGE,
        })).page).toMatchObject([{ id: noteId, canEdit: true, canDelete: true }]);

        const noteScope = { ...scope, noteId, expectedRevision: 1 };
        await expect(owner.authenticated.mutation(api.leads.notes.updateLeadNote, {
          ...noteScope, body: "Owner rewrite",
        })).rejects.toThrow("LEAD_NOTE_FORBIDDEN");
        clock.mockReturnValue(updatedAt);
        await manager.authenticated.mutation(api.leads.notes.updateLeadNote, {
          ...noteScope, body: "Shared opening hours by phone.",
        });
        expect((await list()).page).toEqual([{ canEdit: false, canDelete: true,
          ...original, body: "Shared opening hours by phone.", updatedAt, revision: 2,
        }]);

        await expect(owner.authenticated.mutation(api.leads.notes.removeLeadNote, noteScope))
          .rejects.toThrow("LEAD_NOTE_CHANGED");
        await expect(manager.authenticated.mutation(api.leads.notes.updateLeadNote, {
          ...noteScope, body: "Stale edit",
        })).rejects.toThrow("LEAD_NOTE_CHANGED");
        await owner.authenticated.mutation(api.leads.notes.removeLeadNote, {
          ...noteScope, expectedRevision: 2,
        });
        expect((await list()).page).toEqual([]);
      } finally {
        clock.mockRestore();
      }
    },
  );

  it("denies all note operations without active owner or manager membership", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "notes-access");
    const leadId = await insertCompanyLead(t, companyId);
    const scope = { provider: { kind: "company", id: companyId } as const, leadId };
    const owner = await createUser(t, "notes-access-owner@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const noteId = await owner.authenticated.mutation(api.leads.notes.addLeadNote, {
      ...scope, body: "Private information",
    });
    const admin = await createAdmin(t, "notes-admin@example.ma");
    const staff = await createUser(t, "notes-staff@example.ma");
    const archived = await createUser(t, "notes-archived@example.ma");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    await addCompanyMember(t, companyId, archived.countryUser._id, "manager", "archived");

    for (const [caller, code] of [
      [admin.authenticated, "FORBIDDEN"],
      [staff.authenticated, "FORBIDDEN"],
      [archived.authenticated, "FORBIDDEN"],
      [t, "UNAUTHENTICATED"],
    ] as const) {
      await expect(caller.query(api.leads.notes.listLeadNotes, {
        ...scope, paginationOpts: PAGE,
      })).rejects.toThrow(code);
      await expect(caller.mutation(api.leads.notes.addLeadNote, {
        ...scope, body: "Unauthorized",
      })).rejects.toThrow(code);
      await expect(caller.mutation(api.leads.notes.updateLeadNote, {
        ...scope, noteId, expectedRevision: 1, body: "Unauthorized",
      })).rejects.toThrow(code);
      await expect(caller.mutation(api.leads.notes.removeLeadNote, {
        ...scope, noteId, expectedRevision: 1,
      })).rejects.toThrow(code);
    }
  });

  it("isolates notes by Lead and bounds validation and pagination", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "notes-scope");
    const companyId = await createCompany(t, "notes-other-kind");
    const actor = await createUser(t, "notes-mixed-owner@example.ma");
    await addProfessionalMember(t, professionalId, actor.countryUser._id, "owner");
    await addCompanyMember(t, companyId, actor.countryUser._id, "owner");
    const { authenticated } = actor;
    const provider = { kind: "professional", id: professionalId } as const;
    const leadId = await insertProfessionalLead(t, professionalId);
    const otherLeadId = await insertProfessionalLead(t, professionalId);
    const companyLeadId = await insertCompanyLead(t, companyId);
    const scope = { provider, leadId };

    for (const body of [" \n\t ", "x".repeat(2001)]) {
      await expect(authenticated.mutation(api.leads.notes.addLeadNote, {
        ...scope, body,
      })).rejects.toThrow("INVALID_LEAD_NOTE");
    }
    const first = await authenticated.mutation(api.leads.notes.addLeadNote, {
      ...scope, body: "First note",
    });
    const second = await authenticated.mutation(api.leads.notes.addLeadNote, {
      ...scope, body: "Second note",
    });
    const page = await authenticated.query(api.leads.notes.listLeadNotes, {
      ...scope, paginationOpts: { numItems: 1, cursor: null },
    });
    expect(page.page.map((note) => note.id)).toEqual([second]);
    expect(page.isDone).toBe(false);
    const earlier = await authenticated.query(api.leads.notes.listLeadNotes, {
      ...scope, paginationOpts: { numItems: 1, cursor: page.continueCursor },
    });
    expect(earlier.page.map((note) => note.id)).toEqual([first]);
    expect((await authenticated.query(api.leads.notes.listLeadNotes, {
      ...scope, leadId: otherLeadId, paginationOpts: PAGE,
    })).page).toEqual([]);
    await expect(authenticated.mutation(api.leads.notes.updateLeadNote, {
      ...scope, leadId: otherLeadId, noteId: first, expectedRevision: 1, body: "Wrong Lead",
    })).rejects.toThrow("LEAD_NOTE_NOT_FOUND");
    await expect(authenticated.mutation(api.leads.notes.removeLeadNote, {
      provider: { kind: "company", id: companyId },
      leadId: companyLeadId, noteId: first, expectedRevision: 1,
    })).rejects.toThrow("LEAD_NOTE_NOT_FOUND");
    await expect(authenticated.query(api.leads.notes.listLeadNotes, {
      provider, leadId: companyLeadId, paginationOpts: PAGE,
    })).rejects.toThrow("LEAD_NOT_FOUND");
    const detail = await authenticated.query(api.leads.queries.getProfessionalLead, {
      professionalId, leadId, locale: "en",
    });
    expect(detail).not.toHaveProperty("notes");
  });
});

describe("Lead Follow-ups", () => {
  const followUps = api.leads.followUps;

  it("interprets follow-up times in Morocco and keeps old date-only items due through their day", () => {
    const dueAt = Date.parse("2025-01-11T13:15:00Z");
    expect(parseLeadLocalDateTime("2025-01-11T14:15")).toBe(dueAt);
    expect(leadLocalDateTime(dueAt)).toBe("2025-01-11T14:15");
    expect(parseLeadLocalDateTime("2025-01-11T24:15")).toBeNull();
    expect(parseLeadLocalDateTime("2025-02-30T14:15")).toBeNull();
    expect(leadFollowUpTiming("2025-01-11", dueAt, dueAt - 60_000)).toBe("dueToday");
    expect(leadFollowUpTiming("2025-01-11", dueAt, dueAt + 60_000)).toBe("overdue");
    expect(leadFollowUpTiming("2025-01-11", undefined, dueAt + 60_000)).toBe("dueToday");
    expect(leadFollowUpTiming("2025-01-11", undefined, Date.parse("2025-01-11T23:00:00Z"))).toBe("overdue");
  });

  it.each(["professional", "company"] as const)(
    "keeps %s reminder and activity projections in sync with timed follow-up and note changes",
    async (kind) => {
      const t = createConvexTest(schema);
      const { authenticated, countryUser } = await createUser(t, "crm-daily-owner@example.ma");
      const outsider = await createUser(t, "crm-daily-outsider@example.ma");
      const provider: LeadProviderRef = kind === "professional"
        ? { kind, id: await createProfessional(t, "daily-professional") }
        : { kind, id: await createCompany(t, "daily-company") };
      let leadId: Id<"leads">;
      if (provider.kind === "professional") {
        await addProfessionalMember(t, provider.id, countryUser._id, "manager");
        leadId = await insertProfessionalLead(t, provider.id);
      } else {
        await addCompanyMember(t, provider.id, countryUser._id, "owner");
        await addCompanyMember(t, provider.id, outsider.countryUser._id, "staff");
        leadId = await insertCompanyLead(t, provider.id);
      }
      const scope = { leadId, provider };
      const day = "2025-01-11";
      const now = Date.parse(day + "T12:00:00Z");
      const overdueAt = now - 60_000;
      const upcomingAt = now + 60_000;
      const laterAt = now + 120_000;
      const overdue = await authenticated.mutation(followUps.scheduleLeadFollowUp, {
        ...scope, title: "  Call contact  ", description: " Private reminder ", dueDate: day, dueAt: overdueAt,
      });
      const upcoming = await authenticated.mutation(followUps.scheduleLeadFollowUp, {
        ...scope, title: "Review request", dueDate: day, dueAt: upcomingAt,
      });
      const summary = () => authenticated.query(followUps.getProviderFollowUps, { provider, now });
      const initial = await summary();
      expect(initial.overdue.items).toEqual([expect.objectContaining({ id: overdue, title: "Call contact", dueAt: overdueAt })]);
      expect(initial.upcoming.items).toEqual([expect.objectContaining({ id: upcoming, dueAt: upcomingAt })]);
      expect(await summary()).toEqual(initial);
      expect(initial.overdue.items[0]).not.toHaveProperty("description");
      const list = () => provider.kind === "professional"
        ? authenticated.query(api.leads.queries.listProfessionalLeads, { professionalId: provider.id, locale: "en", paginationOpts: PAGE })
        : authenticated.query(api.leads.queries.listCompanyLeads, { companyId: provider.id, locale: "en", paginationOpts: PAGE });
      expect((await list()).page[0]?.nextFollowUp?.id).toBe(overdue);
      const noteId = await authenticated.mutation(api.leads.notes.addLeadNote, { ...scope, body: "Private note" });
      await authenticated.mutation(api.leads.notes.updateLeadNote, { ...scope, noteId, expectedRevision: 1, body: "Revised private note" });
      await authenticated.mutation(api.leads.notes.removeLeadNote, { ...scope, noteId, expectedRevision: 2 });

      await authenticated.mutation(followUps.updateLeadFollowUp, {
        ...scope, followUpId: overdue, expectedRevision: 1, title: "Call again", description: "", dueDate: day, dueAt: laterAt,
      });
      expect((await summary()).overdue.items).toEqual([]);
      expect((await list()).page[0]?.nextFollowUp?.id).toBe(upcoming);
      const open = await authenticated.query(followUps.listLeadFollowUps, { ...scope, completed: false, paginationOpts: PAGE });
      expect(open.page.find((item) => item.id === overdue)).not.toHaveProperty("description");
      const completeArgs = { ...scope, followUpId: upcoming, expectedRevision: 1 };
      const cancelArgs = { ...scope, followUpId: overdue, expectedRevision: 2 };
      await authenticated.mutation(followUps.completeLeadFollowUp, completeArgs);
      await authenticated.mutation(followUps.completeLeadFollowUp, completeArgs);
      await authenticated.mutation(followUps.cancelLeadFollowUp, cancelArgs);
      await authenticated.mutation(followUps.cancelLeadFollowUp, cancelArgs);
      expect((await summary()).upcoming.items).toEqual([]);
      expect((await list()).page[0]).not.toHaveProperty("nextFollowUp");
      const activityArgs = { ...scope, paginationOpts: PAGE };
      const timeline = await authenticated.query(api.leads.activity.listLeadActivity, activityArgs);
      expect(timeline.page.map((event) => event.kind).sort()).toEqual([
        "follow_up_scheduled", "follow_up_scheduled", "note_created", "note_updated", "note_deleted",
        "follow_up_edited", "follow_up_rescheduled", "follow_up_completed", "follow_up_cancelled",
      ].sort());
      expect(timeline.page.map((event) => event.createdAt)).toEqual(timeline.page.map((event) => event.createdAt).sort((a, b) => b - a));
      expect(timeline.page.every((event) => event.actorDisplayName === countryUser.displayName)).toBe(true);
      expect(JSON.stringify(timeline)).not.toContain("Private");
      await expect(outsider.authenticated.query(api.leads.activity.listLeadActivity, activityArgs)).rejects.toThrow("FORBIDDEN");
      await expect(outsider.authenticated.query(followUps.getProviderFollowUps, { provider, now })).rejects.toThrow("FORBIDDEN");
    },
  );

  it.each(["professional", "company"] as const)(
    "schedules, reschedules, and completes a %s Lead follow-up",
    async (kind) => {
      const t = createConvexTest(schema);
      const { authenticated, countryUser } = await createUser(t, "follow-up-manager@example.ma");
      const provider: LeadProviderRef = kind === "professional"
        ? { kind, id: await createProfessional(t, "follow-ups-practice") }
        : { kind, id: await createCompany(t, "follow-ups-company") };
      if (provider.kind === "professional") {
        await addProfessionalMember(t, provider.id, countryUser._id, "manager");
      } else {
        await addCompanyMember(t, provider.id, countryUser._id, "owner");
      }

      const leadId = provider.kind === "professional"
        ? await insertProfessionalLead(t, provider.id)
        : await insertCompanyLead(t, provider.id);
      const scope = { provider, leadId };
      const list = (completed: boolean) => authenticated.query(followUps.listLeadFollowUps, {
        ...scope, completed, paginationOpts: PAGE,
      });

      const followUpId = await authenticated.mutation(followUps.scheduleLeadFollowUp, {
        ...scope, dueDate: "2026-11-24",
      });
      const futureId = await authenticated.mutation(followUps.scheduleLeadFollowUp, {
        ...scope, dueDate: "2026-11-28",
      });
      expect((await list(false)).page.map(({ id }) => id)).toEqual([followUpId, futureId]);
      expect((await list(true)).page).toEqual([]);

      const original = { ...scope, followUpId, expectedRevision: 1 };
      await authenticated.mutation(followUps.rescheduleLeadFollowUp, {
        ...original, dueDate: "2026-12-02",
      });
      expect((await list(false)).page).toEqual([
        { id: futureId, dueDate: "2026-11-28", completedAt: null, revision: 1 },
        { id: followUpId, dueDate: "2026-12-02", completedAt: null, revision: 2 },
      ]);
      await expect(authenticated.mutation(followUps.completeLeadFollowUp, original))
        .rejects.toThrow("LEAD_FOLLOW_UP_CHANGED");

      const before = Date.now();
      const latest = { ...original, expectedRevision: 2 };
      await authenticated.mutation(followUps.completeLeadFollowUp, latest);
      const result = (await list(true)).page;
      expect(result).toEqual([
        { id: followUpId, dueDate: "2026-12-02", completedAt: expect.any(Number), revision: 3 },
      ]);
      expect(result[0]?.completedAt).toBeGreaterThanOrEqual(before);
      expect(result[0]?.completedAt).toBeLessThanOrEqual(Date.now());
      expect((await list(false)).page.map(({ id }) => id)).toEqual([futureId]);

      await authenticated.mutation(followUps.completeLeadFollowUp, latest);
      expect((await list(true)).page).toEqual(result);
      await expect(authenticated.mutation(followUps.rescheduleLeadFollowUp, {
        ...latest, expectedRevision: 3, dueDate: "2026-12-03",
      })).rejects.toThrow("LEAD_FOLLOW_UP_COMPLETED");
    },
  );

  it("rejects invalid dates and scopes each follow-up to its own Lead", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "follow-ups-privacy");
    const professionalId = await createProfessional(t, "follow-ups-other");
    const owner = await createUser(t, "follow-up-owner@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    await addProfessionalMember(t, professionalId, owner.countryUser._id, "manager");
    const provider = { kind: "company", id: companyId } as const;
    const leadId = await insertCompanyLead(t, companyId);
    const otherLeadId = await insertCompanyLead(t, companyId);
    const professionalLeadId = await insertProfessionalLead(t, professionalId);
    const scope = { provider, leadId };
    const { authenticated } = owner;
    for (const dueDate of ["2026-02-29", "2026-02-30", "0000-01-01", "2026-5-01", "2026-11-24T00:00:00Z"]) {
      await expect(authenticated.mutation(followUps.scheduleLeadFollowUp, { ...scope, dueDate }))
        .rejects.toThrow("INVALID_LEAD_FOLLOW_UP_DATE");
    }
    const followUpId = await authenticated.mutation(followUps.scheduleLeadFollowUp, {
      ...scope, dueDate: "2028-02-29",
    });
    await expect(authenticated.mutation(followUps.rescheduleLeadFollowUp, {
      provider, leadId: otherLeadId, followUpId, expectedRevision: 1, dueDate: "2028-03-01",
    })).rejects.toThrow("LEAD_FOLLOW_UP_NOT_FOUND");
    await expect(authenticated.mutation(followUps.completeLeadFollowUp, {
      provider: { kind: "professional", id: professionalId },
      leadId: professionalLeadId, followUpId, expectedRevision: 1,
    })).rejects.toThrow("LEAD_FOLLOW_UP_NOT_FOUND");
    await expect(authenticated.query(followUps.listLeadFollowUps, {
      provider, leadId: professionalLeadId, completed: false, paginationOpts: PAGE,
    })).rejects.toThrow("LEAD_NOT_FOUND");

    const admin = await createAdmin(t, "follow-up-admin@example.ma");
    const staff = await createUser(t, "follow-up-staff@example.ma");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    const args = { ...scope, followUpId, expectedRevision: 1 };
    for (const caller of [admin.authenticated, staff.authenticated]) {
      await expect(caller.query(followUps.listLeadFollowUps, {
        ...scope, completed: false, paginationOpts: PAGE,
      })).rejects.toThrow("FORBIDDEN");
      await expect(caller.mutation(followUps.scheduleLeadFollowUp, {
        ...scope, dueDate: "2028-03-01",
      })).rejects.toThrow("FORBIDDEN");
      await expect(caller.mutation(followUps.rescheduleLeadFollowUp, {
        ...args, dueDate: "2028-03-01",
      })).rejects.toThrow("FORBIDDEN");
      await expect(caller.mutation(followUps.completeLeadFollowUp, args))
        .rejects.toThrow("FORBIDDEN");
    }
  });

  it("uses the Morocco calendar day at the overdue boundary", () => {
    expect(leadCalendarDate(Date.parse("2025-12-31T22:59:59Z"))).toBe("2025-12-31");
    expect(leadCalendarDate(Date.parse("2025-12-31T23:00:00Z"))).toBe("2026-01-01");
  });
});

describe("Company Lead Assignment", () => {
  const assignments = api.leads.assignment;

  it("assigns, reassigns, and unassigns a Company Lead across list and detail projections", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "lead-assignment-team");
    const leadId = await insertCompanyLead(t, companyId);
    const owner = await createUser(t, "assignment-owner@example.ma");
    const manager = await createUser(t, "assignment-manager@example.ma");
    const sales = await createUser(t, "assignment-sales@example.ma");
    const staff = await createUser(t, "assignment-staff@example.ma");
    const ownerMember = await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const managerMember = await addCompanyMember(t, companyId, manager.countryUser._id, "manager");
    const salesMember = await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    const staffMember = await addCompanyMember(t, companyId, staff.countryUser._id, "staff");

    const roster = await manager.authenticated.query(assignments.listCompanyLeadAssignees, { companyId });
    expect(roster).toEqual(expect.arrayContaining([
      { memberId: ownerMember, displayName: owner.countryUser.displayName, role: "owner" },
      { memberId: managerMember, displayName: manager.countryUser.displayName, role: "manager" },
      { memberId: salesMember, displayName: sales.countryUser.displayName, role: "sales" },
    ]));
    expect(roster).toHaveLength(3);

    const detail = () => owner.authenticated.query(api.leads.queries.getCompanyLead, {
      companyId, leadId, locale: "fr",
    });
    expect(await detail()).not.toHaveProperty("assignment");

    const first = { companyId, leadId, memberId: salesMember, expectedRevision: 0 };
    await expect(owner.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...first, memberId: staffMember,
    })).rejects.toThrow("LEAD_ASSIGNEE_UNAVAILABLE");
    await owner.authenticated.mutation(assignments.setCompanyLeadAssignee, first);
    const current = {
      revision: 1,
      assignee: { status: "active", memberId: salesMember, displayName: sales.countryUser.displayName },
    };
    expect((await detail()).assignment).toEqual(current);
    const inbox = await owner.authenticated.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "fr", paginationOpts: PAGE,
    });
    const lane = await owner.authenticated.query(api.leads.queries.listCompanyLeads, {
      companyId, status: "new", locale: "fr", paginationOpts: PAGE,
    });
    expect(inbox.page[0]?.assignment).toEqual(current);
    expect(lane.page[0]?.assignment).toEqual(current);
    await expect(staff.authenticated.query(api.leads.queries.getCompanyLead, {
      companyId, leadId, locale: "en",
    })).rejects.toThrow("FORBIDDEN");

    await expect(owner.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...first, memberId: null,
    })).rejects.toThrow("LEAD_ASSIGNMENT_CHANGED");
    await manager.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...first, expectedRevision: 1, memberId: ownerMember,
    });
    expect((await detail()).assignment).toMatchObject({ revision: 2, assignee: { memberId: ownerMember } });
    await manager.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...first, expectedRevision: 2, memberId: ownerMember,
    });
    expect((await detail()).assignment?.revision).toBe(2);

    await manager.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...first, expectedRevision: 2, memberId: null,
    });
    expect((await detail()).assignment).toEqual({ revision: 3, assignee: null });

    await t.run((ctx) => ctx.db.patch("countryUsers", sales.countryUser._id, { displayName: "Renamed employee" }));
    const timeline = await owner.authenticated.query(api.leads.activity.listLeadActivity, {
      provider: { kind: "company", id: companyId }, leadId, paginationOpts: PAGE,
    });
    expect(timeline.page).toHaveLength(3);
    expect(timeline.page).toEqual(expect.arrayContaining([
      expect.objectContaining({
        kind: "lead_assigned", actorDisplayName: owner.countryUser.displayName,
        fromAssigneeDisplayName: null, toAssigneeDisplayName: sales.countryUser.displayName,
      }),
      expect.objectContaining({
        kind: "lead_reassigned", actorDisplayName: manager.countryUser.displayName,
        fromAssigneeDisplayName: sales.countryUser.displayName, toAssigneeDisplayName: owner.countryUser.displayName,
      }),
      expect.objectContaining({
        kind: "lead_unassigned", actorDisplayName: manager.countryUser.displayName,
        fromAssigneeDisplayName: owner.countryUser.displayName, toAssigneeDisplayName: null,
      }),
    ]));
    expect(JSON.stringify(timeline.page)).not.toContain(salesMember);
  });

  it("only accepts active members of the exact Company and rechecks assignment eligibility on read", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "assignment-access");
    const otherCompanyId = await createCompany(t, "assignment-other");
    const owner = await createUser(t, "assignment-active-owner@example.ma");
    const sales = await createUser(t, "assignment-active-sales@example.ma");
    const suspended = await createUser(t, "assignment-suspended@example.ma");
    const archived = await createUser(t, "assignment-archived@example.ma");
    const outsider = await createUser(t, "assignment-outsider@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const salesMember = await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    const suspendedMember = await addCompanyMember(t, companyId, suspended.countryUser._id, "sales");
    const archivedMember = await addCompanyMember(t, companyId, archived.countryUser._id, "sales", "archived");
    const outsiderMember = await addCompanyMember(t, otherCompanyId, outsider.countryUser._id, "sales");
    await t.run((ctx) => ctx.db.patch("countryUsers", suspended.countryUser._id, { status: "suspended" }));

    const leadId = await insertCompanyLead(t, companyId);
    const scope = { companyId, leadId, expectedRevision: 0 };
    const roster = await owner.authenticated.query(assignments.listCompanyLeadAssignees, { companyId });
    expect(roster.map(({ role }) => role)).toEqual(["owner", "sales"]);
    for (const memberId of [suspendedMember, archivedMember, outsiderMember]) {
      await expect(owner.authenticated.mutation(assignments.setCompanyLeadAssignee, {
        ...scope, memberId,
      })).rejects.toThrow("LEAD_ASSIGNEE_UNAVAILABLE");
    }
    const admin = await createAdmin(t, "assignment-admin@example.ma");
    for (const caller of [sales.authenticated, outsider.authenticated, admin.authenticated]) {
      await expect(caller.query(assignments.listCompanyLeadAssignees, { companyId })).rejects.toThrow("FORBIDDEN");
      await expect(caller.mutation(assignments.setCompanyLeadAssignee, {
        ...scope, memberId: salesMember,
      })).rejects.toThrow("FORBIDDEN");
    }
    const otherLeadId = await insertCompanyLead(t, otherCompanyId);
    const professionalId = await createProfessional(t, "assignment-professional");
    const professionalLeadId = await insertProfessionalLead(t, professionalId);
    for (const invalidLeadId of [otherLeadId, professionalLeadId]) {
      await expect(owner.authenticated.mutation(assignments.setCompanyLeadAssignee, {
        ...scope, leadId: invalidLeadId, memberId: salesMember,
      })).rejects.toThrow("LEAD_NOT_FOUND");
    }

    await owner.authenticated.mutation(assignments.setCompanyLeadAssignee, { ...scope, memberId: salesMember });
    const detail = () => owner.authenticated.query(api.leads.queries.getCompanyLead, { companyId, leadId, locale: "ar" });
    await t.run((ctx) => ctx.db.patch("companyMembers", salesMember, { status: "archived" }));
    expect((await detail()).assignment).toEqual({ revision: 1, assignee: { status: "inactive" } });
    await owner.authenticated.mutation(assignments.setCompanyLeadAssignee, {
      ...scope, expectedRevision: 1, memberId: null,
    });
    expect((await detail()).assignment).toEqual({ revision: 2, assignee: null });
  });
});

describe("Company Team permissions", () => {
  const team = api.companies.team;

  it("returns a Company-scoped roster and restricts membership changes to its Owner", async () => {
    const t = createConvexTest(schema);
    const slug = "team-roster";
    const companyId = await createCompany(t, slug);
    const otherCompanyId = await createCompany(t, "other-team-roster");
    const owner = await createUser(t, "roster-owner@example.ma");
    const manager = await createUser(t, "roster-manager@example.ma");
    const sales = await createUser(t, "roster-sales@example.ma");
    const staff = await createUser(t, "roster-staff@example.ma");
    const former = await createUser(t, "roster-former@example.ma");
    const admin = await createAdmin(t, "roster-admin@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, manager.countryUser._id, "manager");
    const salesMember = await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, staff.countryUser._id, "staff");
    const formerMember = await addCompanyMember(t, companyId, former.countryUser._id, "staff", "archived");
    const otherMembership = await addCompanyMember(t, otherCompanyId, manager.countryUser._id, "owner");
    const getRoster = (user: typeof owner) => user.authenticated.query(team.getCompanyTeam, { slug });
    const roster = await getRoster(owner);
    expect(roster).toMatchObject({ companyId, displayName: `Company ${slug}`, canManage: true });
    // Removed (archived) members are retained for Lead history but leave the roster.
    expect(roster?.members).toHaveLength(4);
    expect(roster?.members).toEqual(expect.arrayContaining([
      expect.objectContaining({ membershipId: salesMember, displayName: sales.countryUser.displayName, email: "roster-sales@example.ma", role: "sales", status: "active", hasCrmAccess: true }),
    ]));
    expect(roster?.members.some((member) => member.displayName === former.countryUser.displayName)).toBe(false);
    for (const membership of roster?.members ?? []) {
      expect(Object.keys(membership).sort()).toEqual([
        "crmScope",
        "displayName",
        "email",
        "hasCrmAccess",
        "hasCustomPermissions",
        "isEditable",
        "isRemovable",
        "membershipId",
        "permissions",
        "role",
        "status",
        "updatedAt",
      ]);
    }
    // Managers get the same roster read-only and without member emails.
    const managerRoster = await getRoster(manager);
    expect(managerRoster).toEqual({
      ...roster,
      canManage: false,
      canManageOwners: false,
      canGrantTeamManage: false,
      canManageCustomRoles: false,
      canLeave: true,
      viewerMembershipId: expect.any(String),
      viewerRole: "manager",
      viewerPermissions: [
        "listing.edit",
        "listing.submit",
        "affiliations.manage",
        "leads.manage",
        "team.view",
      ],
      members: roster?.members.map((member) => ({
        ...member,
        email: undefined,
        isEditable: false,
        isRemovable: false,
      })),
    });
    for (const caller of [sales, staff, former, admin]) {
      expect(await getRoster(caller)).toBeNull();
    }
    expect(await owner.authenticated.query(team.getCompanyTeam, { slug: "other-team-roster" })).toBeNull();

    const salesRow = roster?.members.find((member) => member.membershipId === salesMember);
    expect(salesRow).toBeDefined();
    const update = {
      companyId, membershipId: salesMember, role: "manager", status: "active",
      expectedUpdatedAt: salesRow!.updatedAt,
    } as const;
    for (const caller of [manager, sales, staff]) {
      await expect(caller.authenticated.mutation(team.updateCompanyTeamMember, update))
        .rejects.toThrow("COMPANY_OWNER_REQUIRED");
    }
    for (const caller of [former, admin]) {
      await expect(caller.authenticated.mutation(team.updateCompanyTeamMember, update))
        .rejects.toThrow("COMPANY_MEMBER_REQUIRED");
    }
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...update, membershipId: otherMembership,
    })).rejects.toThrow("COMPANY_MEMBER_NOT_FOUND");
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...update, membershipId: formerMember,
    })).rejects.toThrow("COMPANY_MEMBER_NOT_FOUND");
    await owner.authenticated.mutation(team.updateCompanyTeamMember, update);
    expect(await getRoster(sales)).toMatchObject({ companyId, canManage: false });
    expect((await getRoster(owner))?.members.find((member) => member.membershipId === salesMember))
      .toMatchObject({ role: "manager", status: "active" });
    expect(await t.run((ctx) => ctx.db.get("companyMembers", otherMembership)))
      .toMatchObject({ companyId: otherCompanyId, role: "owner", status: "active" });
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...update, role: "staff",
    })).rejects.toThrow("COMPANY_TEAM_MEMBER_CHANGED");
  });

  it("prevents administrative membership APIs from granting their caller Company CRM access", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "team-admin-denials");
    const admin = await createAdmin(t, "team-admin@example.ma");
    const leadId = await insertCompanyLead(t, companyId);
    await expect(admin.authenticated.mutation(api.companies.mutations.assignCompanyMember, {
      companyId, countryUserId: admin.countryUser._id, role: "owner",
    })).rejects.toThrow("COMPANY_MEMBER_REQUIRED");
    const staffMember = await addCompanyMember(t, companyId, admin.countryUser._id, "staff");
    await expect(admin.authenticated.mutation(api.companies.mutations.updateCompanyMember, {
      membershipId: staffMember, role: "manager",
    })).rejects.toThrow("COMPANY_MEMBER_REQUIRED");
    await expect(admin.authenticated.query(api.leads.queries.getCompanyLead, {
      companyId, leadId, locale: "en",
    })).rejects.toThrow("FORBIDDEN");
  });

  it("protects the last active Owner during both suspension and role changes", async () => {
    const t = createConvexTest(schema);
    const slug = "team-owners";
    const companyId = await createCompany(t, slug);
    const owner = await createUser(t, "team-owner-a@example.ma");
    const next = await createUser(t, "team-owner-b@example.ma");
    const ownerMember = await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const nextMember = await addCompanyMember(t, companyId, next.countryUser._id, "manager");
    const roster = () => owner.authenticated.query(team.getCompanyTeam, { slug });
    const original = (await roster())!.members.find((member) => member.membershipId === ownerMember)!;
    const candidate = (await roster())!.members.find((member) => member.membershipId === nextMember)!;
    const ownerUpdate = { companyId, membershipId: ownerMember, expectedUpdatedAt: original.updatedAt };
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...ownerUpdate, role: "owner", status: "suspended",
    })).rejects.toThrow("LAST_COMPANY_OWNER_REQUIRED");
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...ownerUpdate, role: "manager", status: "active",
    })).rejects.toThrow("LAST_COMPANY_OWNER_REQUIRED");
    await owner.authenticated.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: nextMember, expectedUpdatedAt: candidate.updatedAt,
      role: "owner", status: "active",
    });
    const promoted = (await roster())!.members.find((member) => member.membershipId === nextMember)!;
    expect(promoted.role).toBe("owner");
    await t.run((ctx) => ctx.db.patch("countryUsers", next.countryUser._id, { status: "suspended" }));
    await expect(owner.authenticated.mutation(team.updateCompanyTeamMember, {
      ...ownerUpdate, role: "owner", status: "suspended",
    })).rejects.toThrow("LAST_COMPANY_OWNER_REQUIRED");
    await owner.authenticated.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: nextMember, expectedUpdatedAt: promoted.updatedAt,
      role: "owner", status: "suspended",
    });
    const suspended = (await roster())!.members.find((member) => member.membershipId === nextMember)!;
    await t.run((ctx) => ctx.db.patch("countryUsers", next.countryUser._id, { status: "active" }));
    await owner.authenticated.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: nextMember, expectedUpdatedAt: suspended.updatedAt,
      role: "owner", status: "active",
    });
    const active = (await roster())!.members.find((member) => member.membershipId === nextMember)!;

    const reductions = await Promise.allSettled([
      owner.authenticated.mutation(team.updateCompanyTeamMember, {
        ...ownerUpdate, role: "owner", status: "suspended",
      }),
      next.authenticated.mutation(team.updateCompanyTeamMember, {
        companyId, membershipId: nextMember, expectedUpdatedAt: active.updatedAt,
        role: "manager", status: "active",
      }),
    ]);
    expect(reductions.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const rejection = reductions.find((result) => result.status === "rejected");
    expect(String(rejection?.reason)).toContain("LAST_COMPANY_OWNER_REQUIRED");
    const activeOwners = await t.run((ctx) => ctx.db.query("companyMembers")
      .withIndex("by_company_and_role", (q) => q.eq("companyId", companyId).eq("role", "owner"))
      .take(2));
    expect(activeOwners.filter((member) => member.status === "active")).toHaveLength(1);
  });
});

describe("Company Lead assignment scopes", () => {
  const queries = api.leads.queries;

  it("filters lists, search, stages, counts, and Overview by the caller's Company membership", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "assignment-scope");
    const otherCompanyId = await createCompany(t, "assignment-other-scope");
    const provider = { kind: "company", id: companyId } as const;
    const owner = await createUser(t, "scope-owner@example.ma");
    const manager = await createUser(t, "scope-manager@example.ma");
    const sales = await createUser(t, "scope-sales@example.ma");
    const managerMember = await addCompanyMember(t, companyId, manager.countryUser._id, "manager");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const salesMember = await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    const otherCompanyOwner = await addCompanyMember(t, otherCompanyId, sales.countryUser._id, "owner");
    const monthStart = Date.UTC(2026, 10, 1);
    const createdAt = monthStart + 12 * 60 * 60 * 1000;
    const mine = await insertCompanyLead(t, companyId, {
      contactName: "Patient Assigned", createdAt, assignment: { memberId: salesMember, revision: 1 },
    });
    const myContacted = await insertCompanyLead(t, companyId, {
      contactName: "Away Contact", status: "contacted", createdAt: createdAt + 1,
      assignment: { memberId: salesMember, revision: 2 },
    });
    const managers = await insertCompanyLead(t, companyId, {
      contactName: "Patient Manager", createdAt: createdAt + 2,
      assignment: { memberId: managerMember, revision: 1 },
    });
    const neverAssigned = await insertCompanyLead(t, companyId, {
      contactName: "Patient Never", createdAt: createdAt + 4,
    });
    const previouslyCleared = await insertCompanyLead(t, companyId, {
      contactName: "Patient Cleared", createdAt: createdAt + 3, assignment: { memberId: null, revision: 5 },
    });
    const otherCompanyLead = await insertCompanyLead(t, otherCompanyId, {
      contactName: "Patient Other Company", createdAt: createdAt + 5,
      assignment: { memberId: otherCompanyOwner, revision: 1 },
    });

    const listArgs = { companyId, locale: "en", paginationOpts: PAGE } as const;
    const all = await owner.authenticated.query(queries.listCompanyLeads, { ...listArgs, assignmentScope: "all" });
    expect(all.page.map(({ id }) => id)).toEqual([neverAssigned, previouslyCleared, managers, myContacted, mine]);
    const managerMine = await manager.authenticated.query(queries.listCompanyLeads, { ...listArgs, assignmentScope: "mine" });
    expect(managerMine.page.map(({ id }) => id)).toEqual([managers]);
    const salesDefault = await sales.authenticated.query(queries.listCompanyLeads, listArgs);
    expect(salesDefault.page.map(({ id }) => id)).toEqual([myContacted, mine]);
    const salesListArgs = { ...listArgs, assignmentScope: "mine", search: "Patient", status: "new" } as const;
    const salesSearch = await sales.authenticated.query(queries.listCompanyLeads, salesListArgs);
    expect(salesSearch.page.map(({ id }) => id)).toEqual([mine]);
    const salesCounts = await sales.authenticated.query(queries.getLeadCounts, { provider });
    expect(salesCounts.total).toEqual({ count: 2, capped: false });
    expect(salesCounts.counts.new.count).toBe(1);
    expect(salesCounts.counts.contacted.count).toBe(1);
    const salesSearchCounts = await sales.authenticated.query(queries.getLeadCounts, {
      provider, assignmentScope: "mine", search: "Patient",
    });
    expect(salesSearchCounts.total.count).toBe(1);
    for (const assignmentScope of ["all", "unassigned"] as const) {
      await expect(sales.authenticated.query(queries.listCompanyLeads, {
        ...listArgs, assignmentScope,
      })).rejects.toThrow("FORBIDDEN");
      await expect(sales.authenticated.query(queries.getLeadCounts, {
        provider, assignmentScope,
      })).rejects.toThrow("FORBIDDEN");
    }

    for (const search of [undefined, "Patient"]) {
      const filters = { assignmentScope: "unassigned", ...(search === undefined ? {} : { search }) } as const;
      const unassigned = await manager.authenticated.query(queries.listCompanyLeads, {
        ...listArgs, ...filters, status: "new",
      });
      const ids = unassigned.page.map(({ id }) => id);
      const expected = [neverAssigned, previouslyCleared];
      if (search !== undefined) {
        ids.sort();
        expected.sort();
      }
      expect(ids, `Unassigned search: ${search ?? "none"}`).toEqual(expected);
      expect(unassigned.page.find(({ id }) => id === previouslyCleared)?.assignment)
        .toEqual({ assignee: null, revision: 5 });
      const totals = await manager.authenticated.query(queries.getLeadCounts, { provider, ...filters });
      expect(totals.counts.new.count).toBe(2);
      expect(totals.total.count).toBe(2);
    }
    const otherResults = await sales.authenticated.query(queries.listCompanyLeads, {
      ...listArgs, companyId: otherCompanyId, assignmentScope: "all",
    });
    expect(otherResults.page.map(({ id }) => id)).toEqual([otherCompanyLead]);
    for (const leadId of [managers, neverAssigned, previouslyCleared, otherCompanyLead]) {
      await expect(sales.authenticated.query(queries.getCompanyLead, {
        companyId, leadId, locale: "en",
      })).rejects.toThrow("LEAD_NOT_FOUND");
    }
    const salesOverview = await sales.authenticated.query(queries.getLeadOverview, { provider, monthStart });
    expect(salesOverview.newLeads.count).toBe(1);
    expect(salesOverview.months.find((month) => month.monthStart === monthStart)?.count).toBe(2);
  });
});

describe("Sales CRM access changes", () => {
  it("rechecks access to private reads and writes after reassignment, suspension, and role changes", async () => {
    const t = createConvexTest(schema);
    const slug = "sales-access-changes";
    const companyId = await createCompany(t, slug);
    const provider = { kind: "company", id: companyId } as const;
    const owner = await createUser(t, "access-owner@example.ma");
    const firstSales = await createUser(t, "access-sales-a@example.ma");
    const secondSales = await createUser(t, "access-sales-b@example.ma");
    await addCompanyMember(t, companyId, owner.countryUser._id, "owner");
    const firstMember = await addCompanyMember(t, companyId, firstSales.countryUser._id, "sales");
    const secondMember = await addCompanyMember(t, companyId, secondSales.countryUser._id, "sales");
    const leadId = await insertCompanyLead(t, companyId);
    const unassignedLeadId = await insertCompanyLead(t, companyId);
    const scope = { provider, leadId };
    const detailArgs = { companyId, leadId, locale: "en" } as const;
    const listArgs = { companyId, locale: "en", paginationOpts: PAGE } as const;
    const { queries, mutations, notes, followUps, assignment, activity } = api.leads;
    const leadQueries = { ...scope, paginationOpts: PAGE };
    const setAssignee = (memberId: Id<"companyMembers"> | null, expectedRevision: number) =>
      owner.authenticated.mutation(assignment.setCompanyLeadAssignee, { companyId, leadId, memberId, expectedRevision });
    const first = firstSales.authenticated;
    const second = secondSales.authenticated;
    const ownerClient = owner.authenticated;

    await setAssignee(firstMember, 0);
    expect(await first.query(queries.getCompanyLead, detailArgs)).toMatchObject({
      id: leadId, assignment: { revision: 1, assignee: { memberId: firstMember } },
    });
    await expect(first.mutation(mutations.updateLeadStatus, {
      ...scope, status: "contacted", expectedStatus: "new",
    })).resolves.toMatchObject({ status: "contacted" });
    const noteId = await first.mutation(notes.addLeadNote, { ...scope, body: "First private note" });
    const noteArgs = { ...scope, noteId, expectedRevision: 1 };
    await first.mutation(notes.updateLeadNote, { ...noteArgs, body: "Updated private note" });
    expect((await first.query(notes.listLeadNotes, leadQueries)).page).toMatchObject([
      { id: noteId, body: "Updated private note", revision: 2 },
    ]);
    const followUpId = await first.mutation(followUps.scheduleLeadFollowUp, {
      ...scope, dueDate: "2027-01-10", title: "Call the requester",
    });
    const followUpArgs = { ...scope, followUpId, expectedRevision: 2 };
    await first.mutation(followUps.rescheduleLeadFollowUp, {
      ...followUpArgs, expectedRevision: 1, dueDate: "2027-01-11",
    });
    expect((await first.query(followUps.listLeadFollowUps, { ...leadQueries, completed: false })).page)
      .toMatchObject([{ id: followUpId, dueDate: "2027-01-11", revision: 2 }]);
    expect((await first.query(queries.getCompanyLead, detailArgs)).nextFollowUp).toMatchObject({ id: followUpId });
    // Sales members see reminders only for the Leads assigned to them (S11b).
    const reminderArgs = { provider, now: Date.UTC(2027, 0, 10) };
    expect((await first.query(followUps.getProviderFollowUps, reminderArgs)).upcoming.items)
      .toMatchObject([{ id: followUpId, leadId }]);

    async function expectPrivateAccessDenied(caller: typeof first, code: string) {
      const readAndWriteChecks = [
        () => caller.query(queries.getCompanyLead, detailArgs),
        () => caller.query(queries.getLeadStatusHistory, leadQueries),
        () => caller.query(activity.listLeadActivity, leadQueries),
        () => caller.query(notes.listLeadNotes, leadQueries),
        () => caller.query(followUps.listLeadFollowUps, { ...leadQueries, completed: false }),
        () => caller.mutation(mutations.updateLeadStatus, { ...scope, status: "won", expectedStatus: "contacted" }),
        () => caller.mutation(notes.addLeadNote, { ...scope, body: "Unauthorized note" }),
        () => caller.mutation(notes.updateLeadNote, { ...noteArgs, expectedRevision: 2, body: "Unauthorized edit" }),
        () => caller.mutation(notes.removeLeadNote, { ...noteArgs, expectedRevision: 2 }),
        () => caller.mutation(followUps.scheduleLeadFollowUp, { ...scope, dueDate: "2027-01-10" }),
        () => caller.mutation(followUps.rescheduleLeadFollowUp, { ...followUpArgs, dueDate: "2027-01-10" }),
        () => caller.mutation(followUps.updateLeadFollowUp, { ...followUpArgs, dueDate: "2027-01-11", title: "Unauthorized edit" }),
        () => caller.mutation(followUps.completeLeadFollowUp, followUpArgs),
        () => caller.mutation(followUps.cancelLeadFollowUp, followUpArgs),
      ];
      for (const check of readAndWriteChecks) {
        await expect(check()).rejects.toThrow(code);
      }
    }

    await expectPrivateAccessDenied(second, "LEAD_NOT_FOUND");
    expect((await second.query(followUps.getProviderFollowUps, reminderArgs)).upcoming.items).toEqual([]);
    await setAssignee(secondMember, 1);
    await expectPrivateAccessDenied(first, "LEAD_NOT_FOUND");
    expect((await first.query(followUps.getProviderFollowUps, reminderArgs)).upcoming.items).toEqual([]);
    expect((await second.query(followUps.getProviderFollowUps, reminderArgs)).upcoming.items)
      .toMatchObject([{ id: followUpId }]);
    expect((await first.query(queries.listCompanyLeads, listArgs)).page).toEqual([]);
    expect((await second.query(notes.listLeadNotes, leadQueries)).page[0]?.body).toBe("Updated private note");
    expect((await second.query(queries.getLeadStatusHistory, leadQueries)).page[0])
      .toMatchObject({ status: "contacted", actorDisplayName: firstSales.countryUser.displayName });
    await second.mutation(followUps.completeLeadFollowUp, followUpArgs);
    // Notes stay with their author: the new assignee cannot edit or delete them; an owner can delete.
    await expect(second.mutation(notes.updateLeadNote, { ...noteArgs, expectedRevision: 2, body: "Not mine" }))
      .rejects.toThrow("LEAD_NOTE_FORBIDDEN");
    await expect(second.mutation(notes.removeLeadNote, { ...noteArgs, expectedRevision: 2 }))
      .rejects.toThrow("LEAD_NOTE_FORBIDDEN");
    await ownerClient.mutation(notes.removeLeadNote, { ...noteArgs, expectedRevision: 2 });
    expect((await second.query(notes.listLeadNotes, leadQueries)).page).toEqual([]);
    expect((await second.query(followUps.listLeadFollowUps, { ...leadQueries, completed: true })).page[0])
      .toMatchObject({ id: followUpId, completedAt: expect.any(Number), revision: 3 });

    const team = api.companies.team;
    const updateSecond = async (role: Doc<"companyMembers">["role"], status: "active" | "suspended") => {
      const roster = await ownerClient.query(team.getCompanyTeam, { slug });
      const row = roster!.members.find((member) => member.membershipId === secondMember)!;
      await ownerClient.mutation(team.updateCompanyTeamMember, {
        companyId, membershipId: secondMember, role, status, expectedUpdatedAt: row.updatedAt,
      });
    };
    await updateSecond("sales", "suspended");
    await expectPrivateAccessDenied(second, "FORBIDDEN");
    await expect(second.query(queries.listCompanyLeads, listArgs)).rejects.toThrow("FORBIDDEN");
    await expect(second.query(queries.getLeadCounts, { provider })).rejects.toThrow("FORBIDDEN");
    expect(await second.query(queries.getCompanyLeadContextBySlug, { slug })).toBeNull();
    expect((await ownerClient.query(queries.getCompanyLead, detailArgs)).assignment)
      .toEqual({ revision: 2, assignee: { status: "inactive" } });
    const eligible = await ownerClient.query(assignment.listCompanyLeadAssignees, { companyId });
    expect(eligible.map(({ memberId }) => memberId)).not.toContain(secondMember);

    await updateSecond("staff", "active");
    await expect(second.query(queries.getCompanyLead, detailArgs)).rejects.toThrow("FORBIDDEN");
    await updateSecond("manager", "active");
    expect(await second.query(queries.getCompanyLead, { ...detailArgs, leadId: unassignedLeadId }))
      .toMatchObject({ id: unassignedLeadId });
    expect((await second.query(queries.getCompanyLeadContextBySlug, { slug }))?.canAssign).toBe(true);
    await updateSecond("sales", "active");
    expect((await second.query(queries.listCompanyLeads, listArgs)).page.map(({ id }) => id)).toEqual([leadId]);
    await expect(second.mutation(assignment.setCompanyLeadAssignee, {
      companyId, leadId, memberId: null, expectedRevision: 2,
    })).rejects.toThrow("FORBIDDEN");
    await setAssignee(null, 2);
    await expect(second.query(queries.getCompanyLead, detailArgs)).rejects.toThrow("LEAD_NOT_FOUND");
    expect(await t.run((ctx) => ctx.db.get("leads", leadId))).toMatchObject({
      status: "contacted", assignment: { memberId: null, revision: 3 },
    });
  });
});

describe("Manual lead entry", () => {
  it("creates phone and walk-in leads with E.164 normalization, validation, archived refusal, and provider isolation", async () => {
    const t = createConvexTest(schema);
    const proId = await createProfessional(t, "manual-pro");
    const otherProId = await createProfessional(t, "manual-other-pro");
    const archivedProId = await t.run((ctx) =>
      ctx.db.insert("professionals", {
        slug: "manual-archived-pro",
        displayName: "Dr Archived",
        profileStatus: "archived",
        verificationStatus: "unverified",
        updatedAt: Date.now(),
      }),
    );
    const companyId = await createCompany(t, "manual-co");
    const archivedCoId = await t.run((ctx) =>
      ctx.db.insert("companies", {
        slug: "manual-archived-co",
        displayName: "Company Archived",
        profileStatus: "archived",
        verificationStatus: "unverified",
        updatedAt: Date.now(),
      }),
    );

    const proOwner = await createUser(t, "manual-pro-owner@example.ma");
    const proManager = await createUser(t, "manual-pro-manager@example.ma");
    const otherOwner = await createUser(t, "manual-other-owner@example.ma");
    const coOwner = await createUser(t, "manual-co-owner@example.ma");
    const coManager = await createUser(t, "manual-co-manager@example.ma");
    const coSales = await createUser(t, "manual-co-sales@example.ma");
    const coStaff = await createUser(t, "manual-co-staff@example.ma");
    const outsider = await createUser(t, "manual-outsider@example.ma");
    const admin = await createAdmin(t, "manual-admin@example.ma");

    await addProfessionalMember(t, proId, proOwner.countryUser._id, "owner");
    await addProfessionalMember(t, proId, proManager.countryUser._id, "manager");
    await addProfessionalMember(t, archivedProId, proOwner.countryUser._id, "owner");
    await addProfessionalMember(t, otherProId, otherOwner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, coOwner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, coManager.countryUser._id, "manager");
    await addCompanyMember(t, companyId, coSales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, coStaff.countryUser._id, "staff");
    await addCompanyMember(t, archivedCoId, coOwner.countryUser._id, "owner");

    const proProvider = { kind: "professional", id: proId } as const;
    const coProvider = { kind: "company", id: companyId } as const;

    // Phone lead with Moroccan national number normalized to E.164 and default status "new".
    const { leadId: phoneLeadId } = await proOwner.authenticated.mutation(
      api.leads.manual.createManualLead,
      {
        provider: proProvider,
        contactName: "  Karima   Benali  ",
        contactPhone: "06 61 23 45 67",
        contactEmail: "  Karima@Example.MA ",
        message: "Appel pour rendez-vous urgent.",
        source: "manual_phone",
      },
    );
    const storedPhone = await t.run((ctx) => ctx.db.get("leads", phoneLeadId));
    expect(storedPhone).toMatchObject({
      targetType: "professional",
      professionalId: proId,
      contactName: "Karima Benali",
      contactPhone: "+212661234567",
      contactEmail: "Karima@Example.MA",
      contactEmailNormalized: "karima@example.ma",
      message: "Appel pour rendez-vous urgent.",
      source: "manual_phone",
      status: "new",
    });
    expect(storedPhone?.lastActivityAt).toBe(storedPhone?.createdAt);
    expect(storedPhone?.requesterCountryUserId).toBeUndefined();
    expect(storedPhone?.spamHidden).toBeUndefined();
    expect(storedPhone?.spamState).toBeUndefined();

    // Manager can create a walk-in lead with an explicit initial status and email-only contact.
    const { leadId: walkInLeadId } = await proManager.authenticated.mutation(
      api.leads.manual.createManualLead,
      {
        provider: proProvider,
        contactName: "Youssef El Amrani",
        contactEmail: "youssef@example.ma",
        message: "Passé au cabinet ce matin.",
        source: "manual_walk_in",
        status: "contacted",
      },
    );
    expect(await t.run((ctx) => ctx.db.get("leads", walkInLeadId))).toMatchObject({
      targetType: "professional",
      professionalId: proId,
      source: "manual_walk_in",
      status: "contacted",
      contactEmail: "youssef@example.ma",
    });

    // Validation checks.
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: proProvider,
        contactName: "   ",
        contactPhone: "0661234567",
        message: "Test",
        source: "manual_phone",
      }),
    ).rejects.toThrow("INVALID_LEAD_CONTACT_NAME");
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: proProvider,
        contactName: "Karima",
        contactPhone: "0661234567",
        message: "   ",
        source: "manual_phone",
      }),
    ).rejects.toThrow("INVALID_LEAD_MESSAGE");
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: proProvider,
        contactName: "Karima",
        message: "No channel",
        source: "manual_phone",
      }),
    ).rejects.toThrow("LEAD_CONTACT_CHANNEL_REQUIRED");
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: proProvider,
        contactName: "Karima",
        contactEmail: "not-an-email",
        message: "Bad email",
        source: "manual_phone",
      }),
    ).rejects.toThrow("INVALID_LEAD_EMAIL");
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: proProvider,
        contactName: "Karima",
        contactPhone: "123",
        message: "Bad phone",
        source: "manual_phone",
      }),
    ).rejects.toThrow("INVALID_LEAD_PHONE");

    // Archived listings are refused.
    await expect(
      proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: { kind: "professional", id: archivedProId },
        contactName: "Karima",
        contactPhone: "0661234567",
        message: "Should fail",
        source: "manual_phone",
      }),
    ).rejects.toThrow("LEAD_LISTING_ARCHIVED");
    await expect(
      coOwner.authenticated.mutation(api.leads.manual.createManualLead, {
        provider: { kind: "company", id: archivedCoId },
        contactName: "Karima",
        contactPhone: "0661234567",
        message: "Should fail",
        source: "manual_walk_in",
      }),
    ).rejects.toThrow("LEAD_LISTING_ARCHIVED");

    // Company owners and managers may add manual leads; sales, staff, outsiders, and admins cannot.
    const { leadId: coLeadId } = await coManager.authenticated.mutation(
      api.leads.manual.createManualLead,
      {
        provider: coProvider,
        contactName: "Clinique Nord",
        contactPhone: "0522 12 34 56",
        message: "Demande devis lit médicalisé.",
        source: "manual_phone",
        status: "qualified",
      },
    );
    expect(await t.run((ctx) => ctx.db.get("leads", coLeadId))).toMatchObject({
      targetType: "company",
      companyId,
      contactPhone: "+212522123456",
      status: "qualified",
    });

    for (const caller of [coSales, coStaff, outsider, admin]) {
      await expect(
        caller.authenticated.mutation(api.leads.manual.createManualLead, {
          provider: coProvider,
          contactName: "Blocked",
          contactPhone: "0661234567",
          message: "Unauthorized",
          source: "manual_phone",
        }),
      ).rejects.toThrow("FORBIDDEN");
    }
    for (const caller of [otherOwner, outsider, admin]) {
      await expect(
        caller.authenticated.mutation(api.leads.manual.createManualLead, {
          provider: proProvider,
          contactName: "Blocked",
          contactPhone: "0661234567",
          message: "Unauthorized",
          source: "manual_phone",
        }),
      ).rejects.toThrow("FORBIDDEN");
    }

    // Provider isolation: otherPro cannot read phoneLeadId.
    await expect(
      otherOwner.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId: otherProId,
        leadId: phoneLeadId,
        locale: "fr",
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");
  });

  it("links a Company's own active product, for any member who may add Leads", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "manual-equipment-co");
    const otherCompanyId = await createCompany(t, "manual-equipment-other");
    const professionalId = await createProfessional(t, "manual-equipment-pro");
    // A Custom Company Role with Lead access only: no `listing.edit`.
    const worker = await createUser(t, "manual-equipment-worker@example.ma");
    const workerMembership = await addCompanyMember(t, companyId, worker.countryUser._id, "staff");
    await t.run((ctx) => ctx.db.patch("companyMembers", workerMembership, { permissions: ["leads.manage"] }));
    const editor = await createUser(t, "manual-equipment-editor@example.ma");
    const editorMembership = await addCompanyMember(t, companyId, editor.countryUser._id, "staff");
    await t.run((ctx) => ctx.db.patch("companyMembers", editorMembership, { permissions: ["listing.edit"] }));
    const sales = await createUser(t, "manual-equipment-sales@example.ma");
    await addCompanyMember(t, companyId, sales.countryUser._id, "sales");
    const otherOwner = await createUser(t, "manual-equipment-other@example.ma");
    await addCompanyMember(t, otherCompanyId, otherOwner.countryUser._id, "owner");
    const proOwner = await createUser(t, "manual-equipment-pro@example.ma");
    await addProfessionalMember(t, professionalId, proOwner.countryUser._id, "owner");

    const products = await t.run(async (ctx) => {
      const names = { nameFr: "Lit", nameAr: "سرير", nameEn: "Bed", updatedAt: 1 };
      const equipmentCategoryId = await ctx.db.insert("equipmentCategories", { key: "beds", slug: "beds", ...names, status: "active" });
      const type = (slug: string, status: "active" | "archived") =>
        ctx.db.insert("equipmentTypes", { key: slug, slug, equipmentCategoryId, ...names, status });
      const bed = await type("bed", "active");
      const retired = await type("retired-bed", "archived");
      const item = (
        owner: Id<"companies">, slug: string, fields: { name?: string; brand?: string } = {},
        status: "active" | "archived" = "active", equipmentTypeId = bed,
      ) => ctx.db.insert("companyEquipment", {
        companyId: owner, equipmentTypeId, slug, ...fields, status, updatedAt: 1,
        offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
      });
      return {
        bed,
        named: await item(companyId, "bed-x1", { name: "Bed X1", brand: "Invacare" }),
        unnamed: await item(companyId, "bed"),
        archived: await item(companyId, "bed-old", { name: "Old bed" }, "archived"),
        retired: await item(companyId, "bed-retired", { name: "Retired bed" }, "active", retired),
        foreign: await item(otherCompanyId, "bed-foreign", { name: "Foreign bed" }),
        custom: await ctx.db.insert("companyEquipment", {
          companyId, slug: "tilt-table", name: "Tilt table", status: "active", updatedAt: 1,
          offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
        }),
      };
    });

    const list = (caller: typeof worker, id = companyId) =>
      caller.authenticated.query(api.leads.manual.listManualLeadProducts, { companyId: id, locale: "fr" });
    expect(await list(worker)).toEqual([
      { id: products.named, name: "Bed X1", brand: "Invacare" },
      { id: products.unnamed, name: "Lit", brand: null },
      { id: products.custom, name: "Tilt table", brand: null },
    ]);
    for (const caller of [sales, editor, otherOwner]) await expect(list(caller)).rejects.toThrow("FORBIDDEN");
    await expect(list(worker, otherCompanyId)).rejects.toThrow("FORBIDDEN");

    const provider = { kind: "company", id: companyId } as const;
    const create = (companyEquipmentId?: Id<"companyEquipment">, contactName = "Caller") =>
      worker.authenticated.mutation(api.leads.manual.createManualLead, {
        provider, contactName, contactPhone: "0661234567", message: "Demande de prix.", source: "manual_phone",
        ...(companyEquipmentId === undefined ? {} : { companyEquipmentId }),
      });
    for (const refused of [products.foreign, products.archived, products.retired]) {
      await expect(create(refused)).rejects.toThrow("LEAD_PRODUCT_UNAVAILABLE");
    }
    await expect(proOwner.authenticated.mutation(api.leads.manual.createManualLead, {
      provider: { kind: "professional", id: professionalId }, contactName: "Caller", contactPhone: "0661234567",
      message: "Demande de prix.", source: "manual_phone", companyEquipmentId: products.named,
    })).rejects.toThrow("LEAD_PRODUCT_UNAVAILABLE");
    expect(await t.run((ctx) => ctx.db.query("leads").take(1))).toEqual([]);

    const { leadId } = await create(products.named, "Named");
    const { leadId: unnamedId } = await create(products.unnamed, "Unnamed");
    const { leadId: customId } = await create(products.custom, "Custom");
    const { leadId: plainId } = await create(undefined, "Plain");
    const read = (id: Id<"leads">) => t.run((ctx) => ctx.db.get("leads", id));
    expect(await read(leadId)).toMatchObject({
      equipmentTypeId: products.bed, companyEquipmentId: products.named, equipmentName: "Bed X1", source: "manual_phone",
    });
    expect(await read(unnamedId)).toMatchObject({ equipmentTypeId: products.bed, companyEquipmentId: products.unnamed });
    expect(await read(unnamedId)).not.toHaveProperty("equipmentName");
    expect(await read(customId)).toMatchObject({ companyEquipmentId: products.custom, equipmentName: "Tilt table" });
    expect(await read(customId)).not.toHaveProperty("equipmentTypeId");
    expect(await read(plainId)).not.toHaveProperty("companyEquipmentId");

    // The inbox, its subject filter, and the export treat it like a public equipment request.
    const { page } = await worker.authenticated.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "fr", subject: "equipment", paginationOpts: { numItems: 10, cursor: null },
    });
    expect(page.map((lead) => lead.contactName).sort()).toEqual(["Custom", "Named", "Unnamed"]);
    expect(page.find((lead) => lead.contactName === "Named")!.context.product)
      .toEqual({ name: "Bed X1", productSlug: "bed-x1", image: null });
    const exported = await worker.authenticated.query(api.leads.export.exportProviderLeads, {
      provider, locale: "fr", subject: "equipment",
    });
    expect(exported.rows.map((row) => row.equipmentName).sort()).toEqual(["Bed X1", "Lit", "Tilt table"]);
  });
});

describe("Bulk lead inbox actions", () => {
  it("bulk-updates status with deduplication, history events, bounds, and strict provider/Sales isolation", async () => {
    const t = createConvexTest(schema);
    const proId = await createProfessional(t, "bulk-pro");
    const otherProId = await createProfessional(t, "bulk-other-pro");
    const companyId = await createCompany(t, "bulk-co");

    const proOwner = await createUser(t, "bulk-pro-owner@example.ma");
    const coOwner = await createUser(t, "bulk-co-owner@example.ma");
    const coSales = await createUser(t, "bulk-co-sales@example.ma");
    const coOtherSales = await createUser(t, "bulk-co-sales2@example.ma");
    const outsider = await createUser(t, "bulk-outsider@example.ma");
    const admin = await createAdmin(t, "bulk-admin@example.ma");

    await addProfessionalMember(t, proId, proOwner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, coOwner.countryUser._id, "owner");
    const salesMember = await addCompanyMember(t, companyId, coSales.countryUser._id, "sales");
    const otherSalesMember = await addCompanyMember(t, companyId, coOtherSales.countryUser._id, "sales");

    const proProvider = { kind: "professional", id: proId } as const;
    const coProvider = { kind: "company", id: companyId } as const;

    const leadA = await insertProfessionalLead(t, proId, { status: "new" });
    const leadB = await insertProfessionalLead(t, proId, { status: "contacted" });
    const leadC = await insertProfessionalLead(t, proId, { status: "new" });
    const foreignLead = await insertProfessionalLead(t, otherProId, { status: "new" });

    // Empty selection rejected.
    await expect(
      proOwner.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: proProvider,
        leadIds: [],
        status: "contacted",
      }),
    ).rejects.toThrow("INVALID_BULK_LEAD_SELECTION");

    // Cross-provider batch rejected atomically (zero leads modified).
    await expect(
      proOwner.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: proProvider,
        leadIds: [leadA, foreignLead],
        status: "qualified",
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");
    expect((await t.run((ctx) => ctx.db.get("leads", leadA)))?.status).toBe("new");

    // Deduplicates leadIds, skips leadB (already "contacted"), records status events.
    const result = await proOwner.authenticated.mutation(
      api.leads.bulk.bulkUpdateLeadStatus,
      {
        provider: proProvider,
        leadIds: [leadA, leadA, leadB, leadC],
        status: "contacted",
      },
    );
    expect(result).toEqual({ updated: 2 });
    expect((await t.run((ctx) => ctx.db.get("leads", leadA)))?.status).toBe("contacted");
    expect((await t.run((ctx) => ctx.db.get("leads", leadC)))?.status).toBe("contacted");

    const historyA = await proOwner.authenticated.query(
      api.leads.queries.getLeadStatusHistory,
      { provider: proProvider, leadId: leadA, paginationOpts: PAGE },
    );
    expect(historyA.page).toHaveLength(1);
    expect(historyA.page[0]).toMatchObject({
      previousStatus: "new",
      status: "contacted",
      actorDisplayName: proOwner.countryUser.displayName,
    });
    const historyB = await proOwner.authenticated.query(
      api.leads.queries.getLeadStatusHistory,
      { provider: proProvider, leadId: leadB, paginationOpts: PAGE },
    );
    expect(historyB.page).toHaveLength(0);

    // > 24 unique leads rejected.
    const twentyFiveLeads: Id<"leads">[] = [];
    for (let i = 0; i < 25; i++) {
      twentyFiveLeads.push(await insertProfessionalLead(t, proId, { status: "new" }));
    }
    await expect(
      proOwner.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: proProvider,
        leadIds: twentyFiveLeads,
        status: "won",
      }),
    ).rejects.toThrow("INVALID_BULK_LEAD_SELECTION");

    // Exactly 24 unique leads succeeds.
    await expect(
      proOwner.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: proProvider,
        leadIds: twentyFiveLeads.slice(0, 24),
        status: "won",
      }),
    ).resolves.toEqual({ updated: 24 });

    // Company Sales: can only bulk-update leads assigned to them.
    const mineLead = await insertCompanyLead(t, companyId, {
      assignment: { memberId: salesMember, revision: 1 },
    });
    const otherAssignedLead = await insertCompanyLead(t, companyId, {
      assignment: { memberId: otherSalesMember, revision: 1 },
    });
    const unassignedLead = await insertCompanyLead(t, companyId);

    await expect(
      coSales.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: coProvider,
        leadIds: [mineLead, otherAssignedLead],
        status: "qualified",
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");
    await expect(
      coSales.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: coProvider,
        leadIds: [mineLead, unassignedLead],
        status: "qualified",
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");
    expect((await t.run((ctx) => ctx.db.get("leads", mineLead)))?.status).toBe("new");

    await expect(
      coSales.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
        provider: coProvider,
        leadIds: [mineLead],
        status: "qualified",
      }),
    ).resolves.toEqual({ updated: 1 });

    // Outsider & Admin refused.
    for (const caller of [outsider, admin]) {
      await expect(
        caller.authenticated.mutation(api.leads.bulk.bulkUpdateLeadStatus, {
          provider: proProvider,
          leadIds: [leadA],
          status: "lost",
        }),
      ).rejects.toThrow("FORBIDDEN");
    }
  });

  it("bulk-sets spam state, cancels open follow-ups, writes spam events, and enforces bounds and isolation", async () => {
    const t = createConvexTest(schema);
    const proId = await createProfessional(t, "bulk-spam-pro");
    const otherProId = await createProfessional(t, "bulk-spam-other");
    const owner = await createUser(t, "bulk-spam-owner@example.ma");
    await addProfessionalMember(t, proId, owner.countryUser._id, "owner");

    const provider = { kind: "professional", id: proId } as const;
    const lead1 = await insertProfessionalLead(t, proId);
    const lead2 = await insertProfessionalLead(t, proId);
    const foreignLead = await insertProfessionalLead(t, otherProId);

    const openFollowUpId = await owner.authenticated.mutation(
      api.leads.followUps.scheduleLeadFollowUp,
      { provider, leadId: lead1, dueDate: "2027-06-15", title: "Call patient" },
    );

    // Cross-provider batch rejected atomically.
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: [lead1, foreignLead],
        spam: true,
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");
    expect((await t.run((ctx) => ctx.db.get("leadFollowUps", openFollowUpId)))?.cancelledAt).toBeUndefined();

    // Reason length bound enforced.
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: [lead1],
        spam: true,
        reason: "a".repeat(501),
      }),
    ).rejects.toThrow("INVALID_SPAM_REASON");

    // Mark both leads as spam -> sets spamState/spamHidden, cancels open follow-up, logs spam events.
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: [lead1, lead2, lead1],
        spam: true,
        reason: "  Bot burst  ",
      }),
    ).resolves.toEqual({ updated: 2 });

    const updated1 = await t.run((ctx) => ctx.db.get("leads", lead1));
    const updated2 = await t.run((ctx) => ctx.db.get("leads", lead2));
    expect(updated1).toMatchObject({ spamState: "spam", spamHidden: true });
    expect(updated2).toMatchObject({ spamState: "spam", spamHidden: true });
    expect((await t.run((ctx) => ctx.db.get("leadFollowUps", openFollowUpId)))?.cancelledAt).toEqual(
      expect.any(Number),
    );

    const history1 = await owner.authenticated.query(
      api.leads.spam.getLeadSpamHistory,
      { provider, leadId: lead1 },
    );
    expect(history1[0]).toMatchObject({
      action: "marked_spam",
      reason: "Bot burst",
      actorDisplayName: owner.countryUser.displayName,
    });

    // Re-marking as spam is a no-op (updated: 0).
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: [lead1, lead2],
        spam: true,
      }),
    ).resolves.toEqual({ updated: 0 });

    // Restoring as not spam clears spamHidden and records marked_not_spam.
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: [lead1],
        spam: false,
      }),
    ).resolves.toEqual({ updated: 1 });
    const restored1 = await t.run((ctx) => ctx.db.get("leads", lead1));
    expect(restored1?.spamState).toBe("not_spam");
    expect(restored1?.spamHidden).toBeUndefined();

    // > 24 unique leads rejected.
    const twentyFive: Id<"leads">[] = [];
    for (let i = 0; i < 25; i++) {
      twentyFive.push(await insertProfessionalLead(t, proId));
    }
    await expect(
      owner.authenticated.mutation(api.leads.bulk.bulkSetLeadSpamState, {
        provider,
        leadIds: twentyFive,
        spam: true,
      }),
    ).rejects.toThrow("INVALID_BULK_LEAD_SELECTION");
  });
});

describe("Bounded CSV export (exportProviderLeads)", () => {
  it("exports privacy-scoped localized rows with status, spam, and Company Sales scope enforcement", async () => {
    const t = createConvexTest(schema);
    const proId = await createProfessional(t, "export-pro");
    const companyId = await createCompany(t, "export-co");

    const proOwner = await createUser(t, "export-pro-owner@example.ma");
    const coOwner = await createUser(t, "export-co-owner@example.ma");
    const coSales = await createUser(t, "export-co-sales@example.ma");
    const coStaff = await createUser(t, "export-co-staff@example.ma");
    const requester = await createUser(t, "export-requester@example.ma");
    const outsider = await createUser(t, "export-outsider@example.ma");
    const admin = await createAdmin(t, "export-admin@example.ma");

    await addProfessionalMember(t, proId, proOwner.countryUser._id, "owner");
    await addCompanyMember(t, companyId, coOwner.countryUser._id, "owner");
    const salesMember = await addCompanyMember(t, companyId, coSales.countryUser._id, "sales");
    await addCompanyMember(t, companyId, coStaff.countryUser._id, "staff");

    const { serviceId, cityId } = await t.run(async (ctx) => {
      const serviceCategoryId = await ctx.db.insert("serviceCategories", {
        key: "soins_export",
        nameFr: "Soins",
        nameAr: "رعاية",
        nameEn: "Care",
        slug: "soins-export",
        status: "active",
        updatedAt: 1,
      });
      const serviceId = await ctx.db.insert("services", {
        key: "soins_infirmiers_export",
        serviceCategoryId,
        nameFr: "Soins infirmiers",
        nameAr: "تمريض منزلي",
        nameEn: "Home nursing",
        slug: "soins-infirmiers-export",
        status: "active",
        updatedAt: 1,
      });
      const regionId = await ctx.db.insert("regions", {
        nameFr: "Rabat-Salé",
        nameAr: "الرباط سلا",
        slug: "rabat-export",
        status: "active",
        updatedAt: 1,
      });
      const provincePrefectureId = await ctx.db.insert("provincesPrefectures", {
        regionId,
        nameFr: "Rabat",
        nameAr: "الرباط",
        slug: "pref-rabat-export",
        type: "prefecture",
        status: "active",
        updatedAt: 1,
      });
      const cityId = await ctx.db.insert("cities", {
        regionId,
        provincePrefectureId,
        nameFr: "Rabat",
        nameAr: "الرباط",
        nameEn: "Rabat",
        slug: "rabat-city-export",
        status: "active",
        updatedAt: 1,
      });
      return { serviceId, cityId };
    });

    await insertProfessionalLead(t, proId, {
      contactName: "Salma",
      contactEmail: "Salma@Example.MA",
      contactEmailNormalized: "salma@example.ma",
      contactPhone: "+212661111111",
      message: "Need home nursing",
      source: "manual_phone",
      status: "new",
      serviceId,
      cityId,
      requesterCountryUserId: requester.countryUser._id,
      createdAt: 1000,
      updatedAt: 1050,
    });
    await insertProfessionalLead(t, proId, {
      contactName: "Spam Bot",
      contactEmail: "bot@example.ma",
      message: "Buy now",
      source: "professional_profile",
      status: "new",
      spamState: "spam",
      spamHidden: true,
      spamSignals: ["honeypot"],
      createdAt: 2000,
      updatedAt: 2000,
    });

    const proProvider = { kind: "professional", id: proId } as const;

    // Default export excludes spam-hidden leads and resolves localized names.
    const exportedEn = await proOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: proProvider, locale: "en" },
    );
    expect(exportedEn).toEqual({
      truncated: false,
      rows: [
        {
          contactName: "Salma",
          contactEmail: "Salma@Example.MA",
          contactPhone: "+212661111111",
          status: "new",
          source: "manual_phone",
          message: "Need home nursing",
          serviceName: "Home nursing",
          equipmentName: null,
          cityName: "Rabat",
          createdAt: 1000,
          updatedAt: 1050,
        },
      ],
    });
    const exportedAr = await proOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: proProvider, locale: "ar" },
    );
    expect(exportedAr.rows[0]).toMatchObject({
      serviceName: "تمريض منزلي",
      cityName: "الرباط",
    });
    // Privacy: no internal IDs or normalized email leaked.
    const serialized = JSON.stringify(exportedEn);
    expect(serialized).not.toContain("requesterCountryUserId");
    expect(serialized).not.toContain("contactEmailNormalized");
    expect(serialized).not.toContain("spamSignals");
    expect(serialized).not.toContain(requester.countryUser._id);

    // spamOnly: true returns ONLY spam-hidden leads (matches the Spam filter view).
    const spamOnlyPro = await proOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: proProvider, locale: "fr", spamOnly: true },
    );
    expect(spamOnlyPro.truncated).toBe(false);
    expect(spamOnlyPro.rows.map((row) => row.contactName)).toEqual(["Spam Bot"]);

    // includeSpam: true returns both spam-hidden and visible leads sorted newest first.
    const withSpam = await proOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: proProvider, locale: "fr", includeSpam: true },
    );
    expect(withSpam.rows.map((row) => row.contactName)).toEqual(["Spam Bot", "Salma"]);

    // Company assignment scopes & Sales isolation.
    const coProvider = { kind: "company", id: companyId } as const;
    await insertCompanyLead(t, companyId, {
      contactName: "Assigned To Sales",
      assignment: { memberId: salesMember, revision: 1 },
      createdAt: 100,
      updatedAt: 100,
    });
    await insertCompanyLead(t, companyId, {
      contactName: "Never Assigned",
      createdAt: 200,
      updatedAt: 200,
    });
    await insertCompanyLead(t, companyId, {
      contactName: "Explicitly Cleared",
      assignment: { memberId: null, revision: 2 },
      createdAt: 300,
      updatedAt: 300,
    });

    // When a Company has zero spam-hidden leads, spamOnly: true returns [] (never normal leads).
    const emptyCompanySpam = await coOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en", assignmentScope: "all", spamOnly: true },
    );
    expect(emptyCompanySpam).toEqual({ rows: [], truncated: false });

    await insertCompanyLead(t, companyId, {
      contactName: "Sales Spam Lead",
      assignment: { memberId: salesMember, revision: 1 },
      spamState: "spam",
      spamHidden: true,
      createdAt: 400,
      updatedAt: 400,
    });
    await insertCompanyLead(t, companyId, {
      contactName: "Unassigned Spam Lead",
      spamState: "spam",
      spamHidden: true,
      createdAt: 500,
      updatedAt: 500,
    });

    const ownerSpamAll = await coOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en", assignmentScope: "all", spamOnly: true },
    );
    expect(ownerSpamAll.rows.map((r) => r.contactName)).toEqual([
      "Unassigned Spam Lead",
      "Sales Spam Lead",
    ]);
    const salesSpamMine = await coSales.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en", spamOnly: true },
    );
    expect(salesSpamMine.rows.map((r) => r.contactName)).toEqual(["Sales Spam Lead"]);

    const ownerAll = await coOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en", assignmentScope: "all" },
    );
    expect(ownerAll.rows.map((r) => r.contactName)).toEqual([
      "Explicitly Cleared",
      "Never Assigned",
      "Assigned To Sales",
    ]);

    const ownerUnassigned = await coOwner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en", assignmentScope: "unassigned" },
    );
    expect(ownerUnassigned.rows.map((r) => r.contactName)).toEqual([
      "Explicitly Cleared",
      "Never Assigned",
    ]);

    const salesMine = await coSales.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider: coProvider, locale: "en" },
    );
    expect(salesMine.rows.map((r) => r.contactName)).toEqual(["Assigned To Sales"]);

    for (const forbiddenScope of ["all", "unassigned"] as const) {
      await expect(
        coSales.authenticated.query(api.leads.export.exportProviderLeads, {
          provider: coProvider,
          locale: "en",
          assignmentScope: forbiddenScope,
        }),
      ).rejects.toThrow("FORBIDDEN");
    }

    for (const caller of [coStaff, outsider, admin]) {
      await expect(
        caller.authenticated.query(api.leads.export.exportProviderLeads, {
          provider: coProvider,
          locale: "en",
        }),
      ).rejects.toThrow("FORBIDDEN");
    }
  });

  it("caps export results at 200 most recent leads and sets truncated accurately", async () => {
    const t = createConvexTest(schema);
    const proId = await createProfessional(t, "export-cap-pro");
    const owner = await createUser(t, "export-cap-owner@example.ma");
    await addProfessionalMember(t, proId, owner.countryUser._id, "owner");

    await t.run(async (ctx) => {
      for (let index = 1; index <= 205; index++) {
        await ctx.db.insert("leads", {
          targetType: "professional",
          professionalId: proId,
          contactName: `Contact ${index}`,
          message: `Message ${index}`,
          source: "professional_profile",
          status: index <= 10 ? "won" : "new",
          createdAt: index * 10,
          updatedAt: index * 10,
        });
      }
    });

    const provider = { kind: "professional", id: proId } as const;
    const capped = await owner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider, locale: "fr" },
    );
    expect(capped.truncated).toBe(true);
    expect(capped.rows).toHaveLength(200);
    expect(capped.rows[0]?.contactName).toBe("Contact 205");
    expect(capped.rows[199]?.contactName).toBe("Contact 6");

    const filtered = await owner.authenticated.query(
      api.leads.export.exportProviderLeads,
      { provider, locale: "fr", status: "won" },
    );
    expect(filtered.truncated).toBe(false);
    expect(filtered.rows).toHaveLength(10);
    expect(filtered.rows[0]?.contactName).toBe("Contact 10");
  });
});

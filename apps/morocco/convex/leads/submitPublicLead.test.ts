/// <reference types="vite/client" />

import { afterEach, describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest, setTestRequestIp } from "../test.setup";
import { senderNetwork } from "./submission";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

let tokenCounter = 0;
function nextToken() {
  tokenCounter += 1;
  return `submission-token-${tokenCounter}-${Date.now()}`;
}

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

type ProfileStatus =
  "draft" | "pending_review" | "published" | "suspended" | "archived";

/**
 * Lead forms open only on managed listings (S22): published fixtures get an
 * active owner so submissions are accepted.
 */
async function addManagingOwner(
  t: TestBackend,
  target: { professionalId: Id<"professionals"> } | { companyId: Id<"companies"> },
) {
  await t.run(async (ctx) => {
    const now = Date.now();
    const countryUserId = await ctx.db.insert("countryUsers", {
      displayName: "Listing owner", email: `owner-${now}-${Math.random()}@example.ma`,
      preferredLocale: "fr", status: "active", createdAt: now, updatedAt: now,
    });
    if ("professionalId" in target) {
      await ctx.db.insert("professionalMembers", {
        professionalId: target.professionalId, countryUserId, role: "owner", status: "active", updatedAt: now,
      });
    } else {
      await ctx.db.insert("companyMembers", {
        companyId: target.companyId, countryUserId, role: "owner", status: "active", updatedAt: now,
      });
    }
  });
}

async function createProfessional(
  t: TestBackend,
  slug: string,
  profileStatus: ProfileStatus = "published",
) {
  const professionalId = await t.run((ctx) =>
    ctx.db.insert("professionals", {
      slug,
      displayName: "Dr " + slug,
      profileStatus,
      verificationStatus: "unverified",
      ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
      updatedAt: Date.now(),
    }),
  );
  await addManagingOwner(t, { professionalId });
  return professionalId;
}

async function createCompany(
  t: TestBackend,
  slug: string,
  profileStatus: ProfileStatus = "published",
) {
  const companyId = await t.run((ctx) =>
    ctx.db.insert("companies", {
      slug,
      displayName: "Company " + slug,
      profileStatus,
      verificationStatus: "unverified",
      ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
      updatedAt: Date.now(),
    }),
  );
  await addManagingOwner(t, { companyId });
  return companyId;
}

function baseArgs(
  targetType: "professional" | "company",
  slug: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    targetType,
    slug,
    contactName: "Visitor Ahmed",
    contactEmail: "visitor@example.ma",
    message: "I would like more information about your services.",
    source:
      targetType === "professional"
        ? "professional_profile"
        : "company_profile",
    submissionToken: nextToken(),
    ...overrides,
  } as Parameters<TestBackend["mutation"]>[1];
}

async function professionalLeads(
  t: TestBackend,
  professionalId: Id<"professionals">,
) {
  return await t.run((ctx) =>
    ctx.db
      .query("leads")
      .withIndex("by_professional_visibility_and_created", (index) =>
        index.eq("professionalId", professionalId),
      )
      .collect(),
  );
}

async function companyLeads(t: TestBackend, companyId: Id<"companies">) {
  return await t.run((ctx) =>
    ctx.db
      .query("leads")
      .withIndex("by_company_visibility_and_created", (index) =>
        index.eq("companyId", companyId),
      )
      .collect(),
  );
}

describe("Public lead submission — target eligibility", () => {
  it("creates leads for published Professional and Company targets", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "qa-nurse");
    const companyId = await createCompany(t, "qa-medical");

    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "qa-nurse"),
      ),
    ).resolves.toEqual({ status: "received" });
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("company", "qa-medical", {
          contactEmail: undefined,
          contactPhone: "+212600112233",
        }),
      ),
    ).resolves.toEqual({ status: "received" });

    expect(await professionalLeads(t, professionalId)).toHaveLength(1);
    expect(await companyLeads(t, companyId)).toHaveLength(1);
  });

  it("associates an authenticated requester, leaves anonymous absent", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "auth-nurse");
    const visitor = await createUser(t, "auth-visitor@example.ma");

    await visitor.authenticated.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "auth-nurse"),
    );
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "auth-nurse"),
    );

    const leads = await professionalLeads(t, professionalId);
    const requesters = leads.map((lead) => lead.requesterCountryUserId ?? null);
    expect(requesters).toContain(visitor.countryUser._id);
    expect(requesters).toContain(null);
    // authSubject is never stored on the Lead.
    expect(JSON.stringify(leads)).not.toContain("authSubject");
  });

  it("rejects every non-published Professional and Company status", async () => {
    const t = createConvexTest(schema);
    for (const status of [
      "draft",
      "pending_review",
      "suspended",
      "archived",
    ] as const) {
      await createProfessional(t, `pro-${status}`, status);
      await createCompany(t, `co-${status}`, status);
      await expect(
        t.mutation(
          api.leads.mutations.submitPublicLead,
          baseArgs("professional", `pro-${status}`),
        ),
      ).rejects.toThrow("not available");
      await expect(
        t.mutation(
          api.leads.mutations.submitPublicLead,
          baseArgs("company", `co-${status}`),
        ),
      ).rejects.toThrow("not available");
    }
  });

  it("rejects unknown targets and wrong target types", async () => {
    const t = createConvexTest(schema);
    await createCompany(t, "real-company");
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "does-not-exist"),
      ),
    ).rejects.toThrow("not available");
    // A company slug submitted as a professional target does not resolve.
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "real-company"),
      ),
    ).rejects.toThrow("not available");
  });
});

describe("Public lead submission — contact validation", () => {
  async function setup() {
    const t = createConvexTest(schema);
    await createProfessional(t, "validate-pro");
    return t;
  }
  const submit = (t: TestBackend, overrides: Record<string, unknown>) =>
    t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "validate-pro", overrides),
    );

  it("requires a name and a message", async () => {
    const t = await setup();
    await expect(submit(t, { contactName: "   " })).rejects.toThrow("name");
    await expect(submit(t, { message: "   " })).rejects.toThrow("message");
  });

  it("accepts email-only, phone-only, and both", async () => {
    const t = await setup();
    await expect(
      submit(t, { contactEmail: "a@example.ma", contactPhone: undefined }),
    ).resolves.toEqual({ status: "received" });
    await expect(
      submit(t, { contactEmail: undefined, contactPhone: "+212600000001" }),
    ).resolves.toEqual({ status: "received" });
    await expect(
      submit(t, {
        contactEmail: "b@example.ma",
        contactPhone: "+212600000002",
      }),
    ).resolves.toEqual({ status: "received" });
  });

  it("rejects missing contact channel, malformed email, and oversized values", async () => {
    const t = await setup();
    await expect(
      submit(t, { contactEmail: undefined, contactPhone: undefined }),
    ).rejects.toThrow("email address or a phone");
    await expect(submit(t, { contactEmail: "not-an-email" })).rejects.toThrow(
      "email",
    );
    await expect(submit(t, { contactName: "n".repeat(200) })).rejects.toThrow(
      "name",
    );
    await expect(submit(t, { message: "m".repeat(5000) })).rejects.toThrow(
      "message",
    );
    await expect(
      submit(t, { contactEmail: undefined, contactPhone: "12345" }),
    ).rejects.toThrow("phone");
  });
});

describe("Public lead submission — server ownership of fields", () => {
  it("always starts new and rejects client-supplied privileged fields", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "fields-pro");
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "fields-pro"),
    );
    const [lead] = await professionalLeads(t, professionalId);
    expect(lead?.status).toBe("new");

    // Extra/privileged args are rejected by the strict Convex arg validator.
    for (const extra of [
      { status: "won" },
      { requesterCountryUserId: "abc" },
      { createdAt: 1 },
    ]) {
      await expect(
        t.mutation(
          api.leads.mutations.submitPublicLead,
          baseArgs("professional", "fields-pro", extra),
        ),
      ).rejects.toThrow();
    }
  });
});

describe("Public lead submission — attribution", () => {
  it("accepts valid source, city context, and safe sourcePath; rejects unsafe", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "attr-pro");
    const { citySlug } = await t.run(async (ctx) => {
      const regionId = await ctx.db.insert("regions", {
        nameFr: "R",
        nameAr: "ر",
        slug: "region-attr",
        status: "active",
        updatedAt: Date.now(),
      });
      const provinceId = await ctx.db.insert("provincesPrefectures", {
        regionId,
        type: "prefecture",
        nameFr: "P",
        nameAr: "ب",
        slug: "province-attr",
        status: "active",
        updatedAt: Date.now(),
      });
      await ctx.db.insert("cities", {
        regionId,
        provincePrefectureId: provinceId,
        nameFr: "Ville",
        nameAr: "مدينة",
        slug: "ville-attr",
        status: "active",
        updatedAt: Date.now(),
      });
      return { citySlug: "ville-attr" };
    });

    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "attr-pro", {
        source: "city",
        citySlug,
        sourcePath: "/en/villes/ville-attr",
      }),
    );
    // Unsafe external sourcePath is dropped, not stored.
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "attr-pro", {
        sourcePath: "https://evil.example.com/x",
      }),
    );

    const leads = await professionalLeads(t, professionalId);
    const withCity = leads.find((lead) => lead.cityId !== undefined);
    expect(withCity?.sourcePath).toBe("/en/villes/ville-attr");
    expect(JSON.stringify(leads)).not.toContain("evil.example.com");
  });

  it("rejects an arbitrary source and an unknown context slug", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "attr-pro-2");
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "attr-pro-2", { source: "facebook_ads" }),
      ),
    ).rejects.toThrow();
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "attr-pro-2", { citySlug: "no-such-city" }),
      ),
    ).rejects.toThrow("context");
  });
});

describe("Public lead submission — anti-spam", () => {
  it("enforces the per-account rate limit without affecting other accounts", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "spam-pro");
    const userA = await createUser(t, "spam-a@example.ma");
    const userB = await createUser(t, "spam-b@example.ma");

    for (let i = 0; i < 5; i += 1) {
      await expect(
        userA.authenticated.mutation(
          api.leads.mutations.submitPublicLead,
          baseArgs("professional", "spam-pro"),
        ),
      ).resolves.toEqual({ status: "received" });
    }
    await expect(
      userA.authenticated.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "spam-pro"),
      ),
    ).rejects.toThrow("Too many requests");
    // A different account is unaffected.
    await expect(
      userB.authenticated.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "spam-pro"),
      ),
    ).resolves.toEqual({ status: "received" });
  });

  it("accepts an empty honeypot and keeps a populated honeypot as hidden suspected spam", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "hp-pro");

    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "hp-pro", { hpField: "" }),
      ),
    ).resolves.toEqual({ status: "received" });
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "hp-pro", { hpField: undefined }),
      ),
    ).resolves.toEqual({ status: "received" });

    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "hp-pro", {
          hpField: "http://spam.example",
        }),
      ),
    ).resolves.toEqual({ status: "received" });

    // Name/email-like values belong on contact fields, not the honeypot —
    // they must not be treated as honeypot signals when hpField stays empty.
    await expect(
      t.mutation(
        api.leads.mutations.submitPublicLead,
        baseArgs("professional", "hp-pro", {
          contactName: "Chrome Autofill Name",
          contactEmail: "autofill@example.ma",
          hpField: "",
        }),
      ),
    ).resolves.toEqual({ status: "received" });

    const leads = await professionalLeads(t, professionalId);
    expect(leads).toHaveLength(4);
    const flagged = leads.filter((lead) => lead.spamState !== undefined);
    expect(flagged).toHaveLength(1);
    expect(flagged[0]).toMatchObject({ spamState: "suspected", spamSignals: ["honeypot"], spamHidden: true });
    const events = await t.run((ctx) => ctx.db.query("leadSpamEvents")
      .withIndex("by_lead_and_created", (q) => q.eq("leadId", flagged[0]!._id)).collect());
    expect(events).toMatchObject([{ action: "flagged_suspected", signals: ["honeypot"] }]);
  });

  it("dedups a repeated submission token", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "dedup-pro");
    const token = nextToken();
    const args = baseArgs("professional", "dedup-pro", {
      submissionToken: token,
    });
    await t.mutation(api.leads.mutations.submitPublicLead, args);
    await t.mutation(api.leads.mutations.submitPublicLead, args);
    expect(await professionalLeads(t, professionalId)).toHaveLength(1);
  });

  it("stores no PII in rate-limit rows", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "pii-pro");
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "pii-pro", {
        contactEmail: "secret@example.ma",
        contactName: "Secret Person",
      }),
    );
    const rows = await t.run((ctx) => ctx.db.query("leadRateLimits").collect());
    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain("secret@example.ma");
    expect(serialized).not.toContain("Secret Person");
  });
});

describe("Public lead submission — per-sender limit", () => {
  afterEach(() => setTestRequestIp(null));

  const submit = (t: TestBackend, targetType: "professional" | "company", slug: string) =>
    t.mutation(api.leads.mutations.submitPublicLead, baseArgs(targetType, slug));
  const received = { status: "received" };

  it.each(["professional", "company"] as const)(
    "stops one sender without blocking other visitors of a %s",
    async (targetType) => {
      const t = createConvexTest(schema);
      const create = targetType === "professional" ? createProfessional : createCompany;
      await create(t, "flooded");
      await create(t, "other");

      setTestRequestIp("203.0.113.7");
      for (let i = 0; i < 5; i += 1) await submit(t, targetType, "flooded");
      for (let i = 0; i < 30; i += 1) {
        await expect(submit(t, targetType, "flooded")).rejects.toThrow("Too many requests");
      }
      // The same sender can still contact another listing.
      await expect(submit(t, targetType, "other")).resolves.toEqual(received);

      setTestRequestIp("203.0.113.8");
      await expect(submit(t, targetType, "flooded")).resolves.toEqual(received);
    },
  );

  it("cannot be bypassed with several accounts on one network", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "accounts-pro");
    const users = [await createUser(t, "one@example.ma"), await createUser(t, "two@example.ma")];
    setTestRequestIp("203.0.113.7");
    const send = (index: number) => users[index % 2]!.authenticated.mutation(
      api.leads.mutations.submitPublicLead, baseArgs("professional", "accounts-pro"),
    );
    for (let i = 0; i < 5; i += 1) await send(i);
    await expect(send(5)).rejects.toThrow("Too many requests");
  });

  it("keeps the per-target limit as a backstop, also without a known address", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "backstop-pro");
    for (let i = 0; i < 30; i += 1) await submit(t, "professional", "backstop-pro");
    await expect(submit(t, "professional", "backstop-pro")).rejects.toThrow("Too many requests");
  });

  it("stores no address and deletes only expired counters", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "prune-pro");
    setTestRequestIp("203.0.113.7");
    await submit(t, "professional", "prune-pro");
    const rows = () => t.run((ctx) => ctx.db.query("leadRateLimits").collect());
    const before = await rows();
    expect(before.some(({ key }) => key.startsWith("sender:"))).toBe(true);
    expect(JSON.stringify(before)).not.toContain("203.0.113");

    await expect(t.mutation(internal.leads.retention.pruneRateLimits, {})).resolves.toEqual({ deleted: 0 });
    await t.run(async (ctx) => {
      for (const row of before.filter(({ key }) => key.startsWith("sender:"))) {
        await ctx.db.patch("leadRateLimits", row._id, { windowStart: Date.now() - 60 * 60 * 1000 });
      }
    });
    await expect(t.mutation(internal.leads.retention.pruneRateLimits, {})).resolves.toEqual({ deleted: 1 });
    expect(await rows()).toHaveLength(before.length - 1);
  });

  it("groups IPv6 addresses by /64 and IPv4-mapped addresses as IPv4", () => {
    expect(senderNetwork("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(senderNetwork("2001:0DB8:0001:0002:bbbb:0:0:9")).toBe("2001:db8:1:2::/64");
    expect(senderNetwork("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(senderNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(senderNetwork("::ffff:cb00:7107")).toBe("::ffff:cb00:7107");
    expect(senderNetwork("::1")).toBe("::1");
  });
});

describe("Public lead submission — privacy and Step 10.1 regression", () => {
  it("returns only a minimal receipt and keeps Provider read rules intact", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const professionalId = await createProfessional(t, "regress-pro");
    const owner = await createUser(t, "regress-owner@example.ma");
    await t.run((ctx) =>
      ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: owner.countryUser._id,
        role: "owner",
        status: "active",
        updatedAt: Date.now(),
      }),
    );
    const stranger = await createUser(t, "regress-stranger@example.ma");
    const admin = await createUser(t, "regress-admin@example.ma");
    await assignRole(t, admin.countryUser._id, "country_admin");

    const receipt = await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("professional", "regress-pro"),
    );
    expect(receipt).toEqual({ status: "received" });
    expect(Object.keys(receipt)).toEqual(["status"]);

    // Owner reads the resulting lead through the Step 10.1 query.
    const list = await owner.authenticated.query(
      api.leads.queries.listProfessionalLeads,
      {
        professionalId,
        locale: "fr",
        paginationOpts: { numItems: 10, cursor: null },
      },
    );
    expect(list.page).toHaveLength(1);

    // Stranger and Admin-without-membership remain denied.
    for (const caller of [stranger, admin]) {
      await expect(
        caller.authenticated.query(api.leads.queries.listProfessionalLeads, {
          professionalId,
          locale: "fr",
          paginationOpts: { numItems: 10, cursor: null },
        }),
      ).rejects.toThrow("access");
    }
  });
});

describe("Public lead submission — equipment", () => {
  async function createProduct(t: TestBackend, companyId: Id<"companies">, slug: string, name?: string) {
    return await t.run(async (ctx) => {
      const names = { nameFr: "Lit", nameAr: "سرير", nameEn: "Bed", status: "active" as const, updatedAt: 1 };
      const equipmentCategoryId = await ctx.db.insert("equipmentCategories", { key: `cat_${slug}`, slug: `cat-${slug}`, ...names });
      const equipmentTypeId = await ctx.db.insert("equipmentTypes", {
        key: `type_${slug}`, slug: `type-${slug}`, equipmentCategoryId, ...names,
      });
      return await ctx.db.insert("companyEquipment", {
        companyId, equipmentTypeId, slug, ...(name === undefined ? {} : { name }),
        offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
        status: "active", updatedAt: 1,
      });
    });
  }

  it("keeps the requested item and separates equipment requests from the others", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "equipment-co");
    const owner = await createUser(t, "equipment-owner@example.ma");
    await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId, countryUserId: owner.countryUser._id, role: "owner", status: "active", updatedAt: 1,
    }));
    const companyEquipmentId = await createProduct(t, companyId, "bed-x1", "Bed X1");

    const submit = (overrides: Record<string, unknown>) =>
      t.mutation(api.leads.mutations.submitPublicLead, baseArgs("company", "equipment-co", overrides) as never);
    await submit({ contactName: "Product visitor", productSlug: "bed-x1", source: "medical_equipment" });
    await submit({ contactName: "Profile visitor" });
    // Sent from a product page before requests recorded the item.
    await submit({ contactName: "Earlier visitor", equipmentTypeSlug: "type-bed-x1" });

    const list = async (subject?: "equipment" | "other") =>
      (await owner.authenticated.query(api.leads.queries.listCompanyLeads, {
        companyId, locale: "en", ...(subject ? { subject } : {}), paginationOpts: { numItems: 10, cursor: null },
      })).page;
    expect(await list()).toHaveLength(3);
    expect((await list("other")).map((lead) => lead.contactName)).toEqual(["Profile visitor"]);
    const equipment = await list("equipment");
    expect(equipment.map((lead) => lead.contactName).sort()).toEqual(["Earlier visitor", "Product visitor"]);
    const product = equipment.find((lead) => lead.contactName === "Product visitor")!;
    expect(product.context.product).toEqual({ name: "Bed X1", productSlug: "bed-x1", image: null });
    expect(product.context.equipmentType).toEqual({ slug: "type-bed-x1", name: "Bed" });

    // The Company has one item of that type, so the earlier request leads to it.
    const earlier = () => list("equipment").then((leads) => leads.find((lead) => lead.contactName === "Earlier visitor")!);
    expect((await earlier()).context.product).toEqual({ name: null, productSlug: "bed-x1", image: null });
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...item } = (await ctx.db.get("companyEquipment", companyEquipmentId))!;
      const second = await ctx.db.insert("companyEquipment", { ...item, slug: "bed-x9" });
      expect([_id, _creationTime]).not.toContain(second);
    });
    expect((await earlier()).context.product).toBeNull();

    const provider = { kind: "company", id: companyId } as const;
    const counts = await owner.authenticated.query(api.leads.queries.getLeadCounts, { provider, subject: "equipment" });
    expect(counts.total).toEqual({ count: 2, capped: false });
    const exported = await owner.authenticated.query(api.leads.export.exportProviderLeads, {
      provider, locale: "en", subject: "equipment",
    });
    expect(exported.rows.map((row) => row.equipmentName).sort()).toEqual(["Bed", "Bed X1"]);

    // A renamed, then removed item leaves the request as it was sent.
    await t.run((ctx) => ctx.db.patch("companyEquipment", companyEquipmentId, { name: "Bed X2", status: "archived" }));
    const after = (await list("equipment")).find((lead) => lead.contactName === "Product visitor")!;
    expect(after.context.product).toEqual({ name: "Bed X1", productSlug: null, image: null });
  });

  it("names and links equipment missing from the catalogue", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "custom-co");
    const owner = await createUser(t, "custom-owner@example.ma");
    const companyEquipmentId = await t.run(async (ctx) => {
      await ctx.db.insert("companyMembers", {
        companyId, countryUserId: owner.countryUser._id, role: "owner", status: "active", updatedAt: 1,
      });
      return await ctx.db.insert("companyEquipment", {
        companyId, slug: "tilt-table", name: "Tilt table",
        offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
        status: "active", updatedAt: 1,
      });
    });
    // The recorded item alone makes it an equipment request, whatever the source.
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("company", "custom-co", { productSlug: "tilt-table", source: "company_profile" }) as never,
    );

    const provider = { kind: "company", id: companyId } as const;
    const list = async (subject: "equipment" | "other") =>
      (await owner.authenticated.query(api.leads.queries.listCompanyLeads, {
        companyId, locale: "en", subject, paginationOpts: { numItems: 10, cursor: null },
      })).page;
    expect(await list("other")).toEqual([]);
    expect((await list("equipment"))[0]?.context).toMatchObject({
      equipmentType: null, product: { name: "Tilt table", productSlug: "tilt-table", image: null },
    });
    const counts = await owner.authenticated.query(api.leads.queries.getLeadCounts, { provider, subject: "equipment" });
    expect(counts.total.count).toBe(1);
    const exported = await owner.authenticated.query(api.leads.export.exportProviderLeads, { provider, locale: "en", subject: "equipment" });
    expect(exported.rows.map((row) => row.equipmentName)).toEqual(["Tilt table"]);

    await t.run((ctx) => ctx.db.patch("companyEquipment", companyEquipmentId, { status: "archived" }));
    expect((await list("equipment"))[0]?.context.product).toEqual({ name: "Tilt table", productSlug: null, image: null });
  });

  it("never attaches another Company's item, and keeps the request", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "asked-co");
    await createProduct(t, await createCompany(t, "other-co"), "foreign-bed", "Foreign bed");
    await t.mutation(
      api.leads.mutations.submitPublicLead,
      baseArgs("company", "asked-co", { productSlug: "foreign-bed", source: "medical_equipment" }) as never,
    );
    const [lead] = await companyLeads(t, companyId);
    expect(lead).toBeDefined();
    expect(lead!.companyEquipmentId).toBeUndefined();
    expect(lead!.equipmentName).toBeUndefined();
  });
});

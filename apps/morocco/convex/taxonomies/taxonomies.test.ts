/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import {
  DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
  OWNER_ONLY_PERMISSION_KEYS,
  ROLES,
  type RoleKey,
} from "../authorization/catalog";
import { registrationKeysForProfession } from "../providers/registrationValidators";
import {
  REVIEWED_COMPANY_CATEGORIES,
  REVIEWED_EQUIPMENT_CATEGORIES,
  REVIEWED_EQUIPMENT_TYPES,
  REVIEWED_PROFESSIONS,
  REVIEWED_PROFESSION_SPECIALTIES,
  REVIEWED_SERVICE_CATEGORIES,
  REVIEWED_SERVICES,
  REVIEWED_SPECIALTIES,
} from "./data/reviewed";
import { sanitizeTaxonomyKey, sanitizeTaxonomySlug } from "./helpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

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
    if (role === null) throw new Error(`Missing role ${roleKey}`);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function createUserWithRole(
  t: TestBackend,
  roleKey: RoleKey,
  suffix: string,
) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const user = await createAuthenticatedCountryUser(
    t,
    `taxonomy-${suffix}@example.ma`,
  );
  await assignRole(t, user.countryUser._id, roleKey);
  return user;
}

async function createCountryAdmin(t: TestBackend, suffix: string) {
  return await createUserWithRole(t, "country_admin", suffix);
}

async function grantTaxonomyPermission(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
) {
  await t.run(async (ctx) => {
    const permission = await ctx.db
      .query("permissions")
      .withIndex("by_key", (index) => index.eq("key", "taxonomy.manage"))
      .unique();
    if (permission === null) throw new Error("Missing taxonomy permission");
    await ctx.db.insert("permissionAssignments", {
      countryUserId,
      permissionId: permission._id,
      grantedBy: countryUserId,
      createdAt: Date.now(),
    });
  });
}

async function createProfession(
  admin: Awaited<ReturnType<typeof createCountryAdmin>>["authenticated"],
  suffix: string,
) {
  const safeSuffix = suffix.replaceAll("_", "-");
  return await admin.mutation(api.taxonomies.mutations.createProfession, {
    key: `profession-${safeSuffix}`,
    slug: `profession-${safeSuffix}`,
    nameFr: `Profession ${suffix}`,
    nameAr: `مهنة ${suffix}`,
    status: "active",
  });
}

async function createSpecialty(
  admin: Awaited<ReturnType<typeof createCountryAdmin>>["authenticated"],
  suffix: string,
) {
  return await admin.mutation(api.taxonomies.mutations.createSpecialty, {
    key: `specialty-${suffix}`,
    slug: `specialty-${suffix}`,
    nameFr: `Spécialité ${suffix}`,
    nameAr: `تخصص ${suffix}`,
    status: "active",
  });
}

describe("Morocco core taxonomies", () => {
  it("allows an authorized country admin to create a bilingual profession", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "create");

    await authenticated.mutation(api.taxonomies.mutations.createProfession, {
      key: "test-doctor",
      slug: "medecin-test",
      nameFr: "Médecin de test",
      nameAr: "طبيب اختبار",
      status: "active",
      sortOrder: 10,
    });

    await expect(
      t.query(api.taxonomies.queries.getProfessionBySlug, {
        slug: "medecin-test",
      }),
    ).resolves.toMatchObject({
      key: "test-doctor",
      nameFr: "Médecin de test",
      nameAr: "طبيب اختبار",
    });
  });

  it("denies visitors and roles without an explicit taxonomy grant", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const visitor = await createAuthenticatedCountryUser(
      t,
      "taxonomy-visitor@example.ma",
    );

    await expect(
      visitor.authenticated.mutation(
        api.taxonomies.mutations.createProfession,
        {
          key: "forbidden",
          slug: "forbidden",
          nameFr: "Interdit",
          nameAr: "ممنوع",
          status: "active",
        },
      ),
    ).rejects.toThrow("permission");

    for (const roleKey of ["platform_admin", "country_staff"] as const) {
      const user = await createUserWithRole(t, roleKey, roleKey);
      await expect(
        user.authenticated.mutation(api.taxonomies.mutations.createProfession, {
          key: `forbidden-${roleKey}`,
          slug: `forbidden-${roleKey}`,
          nameFr: "Interdit",
          nameAr: "ممنوع",
          status: "active",
        }),
      ).rejects.toThrow("permission");

      await grantTaxonomyPermission(t, user.countryUser._id);
      await expect(
        createProfession(user.authenticated, `allowed-${roleKey}`),
      ).resolves.toBeDefined();
    }
  });

  it("rejects duplicate profession and specialty keys or slugs", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "duplicates");
    await createProfession(authenticated, "duplicate");
    await createSpecialty(authenticated, "duplicate");

    await expect(
      authenticated.mutation(api.taxonomies.mutations.createProfession, {
        key: "profession-duplicate",
        slug: "another-profession",
        nameFr: "Autre profession",
        nameAr: "مهنة أخرى",
        status: "active",
      }),
    ).rejects.toThrow("key");
    await expect(
      authenticated.mutation(api.taxonomies.mutations.createProfession, {
        key: "another-profession",
        slug: "profession-duplicate",
        nameFr: "Autre profession",
        nameAr: "مهنة أخرى",
        status: "active",
      }),
    ).rejects.toThrow("slug");
    await expect(
      authenticated.mutation(api.taxonomies.mutations.createSpecialty, {
        key: "specialty-duplicate",
        slug: "another-specialty",
        nameFr: "Autre spécialité",
        nameAr: "تخصص آخر",
        status: "active",
      }),
    ).rejects.toThrow("key");
    await expect(
      authenticated.mutation(api.taxonomies.mutations.createSpecialty, {
        key: "another-specialty",
        slug: "specialty-duplicate",
        nameFr: "Autre spécialité",
        nameAr: "تخصص آخر",
        status: "active",
      }),
    ).rejects.toThrow("slug");
  });

  it("validates profession-specialty parents, status, and uniqueness", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "relationships");
    const professionId = await createProfession(authenticated, "relationship");
    const specialtyId = await createSpecialty(authenticated, "relationship");
    const missingIds = await t.run(async (ctx) => {
      const missingProfessionId = await ctx.db.insert("professions", {
        key: "temporary-profession",
        slug: "temporary-profession",
        nameFr: "Temporaire",
        nameAr: "مؤقت",
        status: "active",
        updatedAt: Date.now(),
      });
      const missingSpecialtyId = await ctx.db.insert("specialties", {
        key: "temporary-specialty",
        slug: "temporary-specialty",
        nameFr: "Temporaire",
        nameAr: "مؤقت",
        status: "active",
        updatedAt: Date.now(),
      });
      await ctx.db.delete("professions", missingProfessionId);
      await ctx.db.delete("specialties", missingSpecialtyId);
      return { missingProfessionId, missingSpecialtyId };
    });

    await expect(
      authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, {
        professionId: missingIds.missingProfessionId,
        specialtyId,
      }),
    ).rejects.toThrow("Profession was not found");
    await expect(
      authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, {
        professionId,
        specialtyId: missingIds.missingSpecialtyId,
      }),
    ).rejects.toThrow("Specialty was not found");

    await authenticated.mutation(
      api.taxonomies.mutations.linkProfessionSpecialty,
      { professionId, specialtyId },
    );
    await expect(
      authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, {
        professionId,
        specialtyId,
      }),
    ).rejects.toThrow("already exists");

    const archivedProfessionId = await authenticated.mutation(
      api.taxonomies.mutations.createProfession,
      {
        key: "archived-profession",
        slug: "archived-profession",
        nameFr: "Profession archivée",
        nameAr: "مهنة مؤرشفة",
        status: "archived",
      },
    );
    await expect(
      authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, {
        professionId: archivedProfessionId,
        specialtyId,
      }),
    ).rejects.toThrow("archived");

    const archivedSpecialtyId = await authenticated.mutation(
      api.taxonomies.mutations.createSpecialty,
      {
        key: "archived-specialty",
        slug: "archived-specialty",
        nameFr: "Spécialité archivée",
        nameAr: "تخصص مؤرشف",
        status: "archived",
      },
    );
    await expect(
      authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, {
        professionId,
        specialtyId: archivedSpecialtyId,
      }),
    ).rejects.toThrow("archived");
  });

  it("protects active profession and specialty relationships from parent archival", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "archive-links");
    const professionId = await createProfession(authenticated, "archive-links");
    const specialtyId = await createSpecialty(authenticated, "archive-links");
    const relationshipId = await authenticated.mutation(
      api.taxonomies.mutations.linkProfessionSpecialty,
      { professionId, specialtyId },
    );

    await expect(
      authenticated.mutation(api.taxonomies.mutations.archiveProfession, {
        professionId,
      }),
    ).rejects.toThrow("relationships first");
    await expect(
      authenticated.mutation(api.taxonomies.mutations.archiveSpecialty, {
        specialtyId,
      }),
    ).rejects.toThrow("relationships first");

    await authenticated.mutation(
      api.taxonomies.mutations.archiveProfessionSpecialty,
      { professionSpecialtyId: relationshipId },
    );
    await expect(
      authenticated.mutation(api.taxonomies.mutations.archiveProfession, {
        professionId,
      }),
    ).resolves.toBeNull();
  });

  it("requires active service parents and protects categories with active services", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "services");
    const categoryId = await authenticated.mutation(
      api.taxonomies.mutations.createServiceCategory,
      {
        key: "test-care",
        slug: "test-care",
        nameFr: "Soins test",
        nameAr: "رعاية اختبار",
        status: "inactive",
      },
    );

    await expect(
      authenticated.mutation(api.taxonomies.mutations.createService, {
        serviceCategoryId: categoryId,
        key: "active-test-service",
        slug: "active-test-service",
        nameFr: "Service actif",
        nameAr: "خدمة نشطة",
        status: "active",
      }),
    ).rejects.toThrow("active service category");

    await authenticated.mutation(
      api.taxonomies.mutations.updateServiceCategory,
      { serviceCategoryId: categoryId, status: "active" },
    );
    await authenticated.mutation(api.taxonomies.mutations.createService, {
      serviceCategoryId: categoryId,
      key: "active-test-service",
      slug: "active-test-service",
      nameFr: "Service actif",
      nameAr: "خدمة نشطة",
      status: "active",
    });
    await expect(
      authenticated.mutation(api.taxonomies.mutations.archiveServiceCategory, {
        serviceCategoryId: categoryId,
      }),
    ).rejects.toThrow("active services");
  });

  it("requires active equipment parents and protects categories with active types", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "equipment");
    const categoryId = await authenticated.mutation(
      api.taxonomies.mutations.createEquipmentCategory,
      {
        key: "test-equipment",
        slug: "test-equipment",
        nameFr: "Équipement test",
        nameAr: "تجهيز اختبار",
        status: "inactive",
      },
    );

    await expect(
      authenticated.mutation(api.taxonomies.mutations.createEquipmentType, {
        equipmentCategoryId: categoryId,
        key: "active-test-equipment",
        slug: "active-test-equipment",
        nameFr: "Type actif",
        nameAr: "نوع نشط",
        status: "active",
      }),
    ).rejects.toThrow("active equipment category");

    await authenticated.mutation(
      api.taxonomies.mutations.updateEquipmentCategory,
      { equipmentCategoryId: categoryId, status: "active" },
    );
    await authenticated.mutation(api.taxonomies.mutations.createEquipmentType, {
      equipmentCategoryId: categoryId,
      key: "active-test-equipment",
      slug: "active-test-equipment",
      nameFr: "Type actif",
      nameAr: "نوع نشط",
      status: "active",
    });
    await expect(
      authenticated.mutation(
        api.taxonomies.mutations.archiveEquipmentCategory,
        { equipmentCategoryId: categoryId },
      ),
    ).rejects.toThrow("active types");
  });

  it("excludes inactive and archived records from public queries", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "visibility");
    const activeId = await createProfession(authenticated, "visible");
    await authenticated.mutation(api.taxonomies.mutations.createProfession, {
      key: "inactive-profession",
      slug: "inactive-profession",
      nameFr: "Inactive",
      nameAr: "غير نشط",
      status: "inactive",
    });
    await authenticated.mutation(api.taxonomies.mutations.createProfession, {
      key: "archived-profession-public",
      slug: "archived-profession-public",
      nameFr: "Archivée",
      nameAr: "مؤرشفة",
      status: "archived",
    });

    const active = await t.query(
      api.taxonomies.queries.listActiveProfessions,
      {},
    );
    expect(active.map(({ _id }) => _id)).toContain(activeId);
    expect(active.map(({ slug }) => slug)).not.toContain("inactive-profession");
    await expect(
      t.query(api.taxonomies.queries.getProfessionBySlug, {
        slug: "archived-profession-public",
      }),
    ).resolves.toBeNull();
  });

  it("does not expose key or slug through generic updates", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "immutable");
    const professionId = await createProfession(authenticated, "immutable");

    await expect(
      authenticated.mutation(api.taxonomies.mutations.updateProfession, {
        professionId,
        key: "changed-key",
      } as never),
    ).rejects.toThrow();
    await expect(
      authenticated.mutation(api.taxonomies.mutations.updateProfession, {
        professionId,
        slug: "changed-slug",
      } as never),
    ).rejects.toThrow();
  });

  it("scopes key and slug uniqueness to each taxonomy family", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "family-scope");
    await authenticated.mutation(api.taxonomies.mutations.createProfession, {
      key: "shared-concept",
      slug: "shared-concept",
      nameFr: "Profession partagée",
      nameAr: "مهنة مشتركة",
      status: "active",
    });
    await expect(
      authenticated.mutation(api.taxonomies.mutations.createSpecialty, {
        key: "shared-concept",
        slug: "shared-concept",
        nameFr: "Spécialité partagée",
        nameAr: "تخصص مشترك",
        status: "active",
      }),
    ).resolves.toBeDefined();
  });

  it("seeds reviewed bilingual catalogs idempotently", async () => {
    const t = createConvexTest(schema);
    const first = await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
    const second = await t.mutation(
      internal.taxonomies.seed.seedTaxonomies,
      {},
    );

    expect(first).toEqual({
      professions: {
        created: REVIEWED_PROFESSIONS.length,
        updated: 0,
        skipped: 0,
      },
      specialties: {
        created: REVIEWED_SPECIALTIES.length,
        updated: 0,
        skipped: 0,
      },
      professionSpecialties: {
        created: REVIEWED_PROFESSION_SPECIALTIES.length,
        skipped: 0,
      },
      serviceCategories: {
        created: REVIEWED_SERVICE_CATEGORIES.length,
        updated: 0,
        skipped: 0,
      },
      services: { created: REVIEWED_SERVICES.length, updated: 0, skipped: 0 },
      companyCategories: {
        created: REVIEWED_COMPANY_CATEGORIES.length,
        updated: 0,
        skipped: 0,
      },
      equipmentCategories: {
        created: REVIEWED_EQUIPMENT_CATEGORIES.length,
        updated: 0,
        skipped: 0,
      },
      equipmentTypes: {
        created: REVIEWED_EQUIPMENT_TYPES.length,
        updated: 0,
        skipped: 0,
      },
    });
    expect(second).toEqual({
      professions: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_PROFESSIONS.length,
      },
      specialties: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_SPECIALTIES.length,
      },
      professionSpecialties: {
        created: 0,
        skipped: REVIEWED_PROFESSION_SPECIALTIES.length,
      },
      serviceCategories: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_SERVICE_CATEGORIES.length,
      },
      services: { created: 0, updated: 0, skipped: REVIEWED_SERVICES.length },
      companyCategories: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_COMPANY_CATEGORIES.length,
      },
      equipmentCategories: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_EQUIPMENT_CATEGORIES.length,
      },
      equipmentTypes: {
        created: 0,
        updated: 0,
        skipped: REVIEWED_EQUIPMENT_TYPES.length,
      },
    });

    await expect(
      t.query(api.taxonomies.queries.getEquipmentTypeBySlug, {
        slug: "lit-medicalise",
      }),
    ).resolves.toMatchObject({
      key: "hospital-bed",
      nameFr: "Lit médicalisé",
      nameAr: "سرير طبي",
      nameEn: "Hospital Bed",
    });
  });

  it("preserves archived status and custom records during seeding", async () => {
    const t = createConvexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("companyCategories", {
        key: "medical-equipment",
        slug: "materiel-medical",
        nameFr: "Libellé archivé",
        nameAr: "تسمية مؤرشفة",
        status: "archived",
        sortOrder: 999,
        updatedAt: 1,
      });
      await ctx.db.insert("companyCategories", {
        key: "custom-category",
        slug: "categorie-personnalisee",
        nameFr: "Catégorie personnalisée",
        nameAr: "فئة مخصصة",
        status: "active",
        updatedAt: 1,
      });
    });

    const result = await t.mutation(
      internal.taxonomies.seed.seedTaxonomies,
      {},
    );
    const records = await t.run(async (ctx) =>
      Promise.all([
        ctx.db
          .query("companyCategories")
          .withIndex("by_key", (index) => index.eq("key", "medical-equipment"))
          .unique(),
        ctx.db
          .query("companyCategories")
          .withIndex("by_key", (index) => index.eq("key", "custom-category"))
          .unique(),
      ]),
    );

    expect(result.companyCategories).toEqual({
      created: REVIEWED_COMPANY_CATEGORIES.length - 1,
      updated: 0,
      skipped: 1,
    });
    expect(records[0]).toMatchObject({
      status: "archived",
      nameFr: "Libellé archivé",
      sortOrder: 999,
    });
    expect(records[1]).toMatchObject({ key: "custom-category" });
  });

  it("backfills nameEn without changing French, Arabic, keys, or slugs", async () => {
    const t = createConvexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("professions", {
        key: "doctor",
        slug: "medecin",
        nameFr: "Médecin conservé",
        nameAr: "طبيب محفوظ",
        status: "active",
        sortOrder: 10,
        updatedAt: 1,
      });
    });

    const result = await t.mutation(
      internal.taxonomies.seed.seedTaxonomies,
      {},
    );
    const profession = await t.run(async (ctx) =>
      ctx.db
        .query("professions")
        .withIndex("by_key", (index) => index.eq("key", "doctor"))
        .unique(),
    );

    expect(result.professions.updated).toBe(1);
    expect(profession).toMatchObject({
      key: "doctor",
      slug: "medecin",
      nameFr: "Médecin conservé",
      nameAr: "طبيب محفوظ",
      nameEn: "Doctor",
      status: "active",
    });
  });

  it("fails clearly instead of changing a conflicting stable seed identity", async () => {
    const t = createConvexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("professions", {
        key: "doctor",
        slug: "conflicting-doctor-slug",
        nameFr: "Médecin",
        nameAr: "طبيب",
        status: "active",
        updatedAt: 1,
      });
    });

    await expect(
      t.mutation(internal.taxonomies.seed.seedTaxonomies, {}),
    ).rejects.toThrow("stable identity");
  });

  it("keeps owner permissions protected while assigning taxonomy management correctly", () => {
    const owner = ROLES.find(({ key }) => key === "platform_owner")!;
    const countryAdmin = ROLES.find(({ key }) => key === "country_admin")!;
    const platformAdmin = ROLES.find(({ key }) => key === "platform_admin")!;
    const countryStaff = ROLES.find(({ key }) => key === "country_staff")!;

    expect(owner.permissions).toContain("taxonomy.manage");
    expect(countryAdmin.permissions).toContain("taxonomy.manage");
    expect(platformAdmin.permissions).not.toContain("taxonomy.manage");
    expect(countryStaff.permissions).not.toContain("taxonomy.manage");
    expect(DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS).toContain(
      "taxonomy.manage",
    );
    expect(
      OWNER_ONLY_PERMISSION_KEYS.some((permission) =>
        DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS.includes(permission as never),
      ),
    ).toBe(false);
  });

  it("keeps reviewed catalog keys, slugs, and translations valid and preserves original entries", () => {
    const assertFamilyValid = (
      records: readonly {
        key: string;
        slug: string;
        nameFr: string;
        nameAr: string;
        nameEn: string;
      }[],
    ) => {
      const keys = new Set<string>();
      const slugs = new Set<string>();
      for (const record of records) {
        expect(sanitizeTaxonomyKey(record.key)).toBe(record.key);
        expect(sanitizeTaxonomySlug(record.slug)).toBe(record.slug);
        expect(record.nameFr.trim().length).toBeGreaterThan(0);
        expect(record.nameAr.trim().length).toBeGreaterThan(0);
        expect(record.nameEn.trim().length).toBeGreaterThan(0);
        expect(keys.has(record.key)).toBe(false);
        expect(slugs.has(record.slug)).toBe(false);
        keys.add(record.key);
        slugs.add(record.slug);
      }
    };

    assertFamilyValid(REVIEWED_PROFESSIONS);
    assertFamilyValid(REVIEWED_SPECIALTIES);
    assertFamilyValid(REVIEWED_SERVICE_CATEGORIES);
    assertFamilyValid(REVIEWED_SERVICES);
    expect(REVIEWED_SPECIALTIES.length).toBeLessThan(256);

    // Original professions and specialties stay untouched for stable URLs.
    expect(REVIEWED_PROFESSIONS.slice(0, 4).map(({ key, slug }) => ({ key, slug }))).toEqual([
      { key: "doctor", slug: "medecin" },
      { key: "nurse", slug: "infirmier" },
      { key: "physiotherapist", slug: "kinesitherapeute" },
      { key: "life-assistant", slug: "auxiliaire-de-vie" },
    ]);
    expect(REVIEWED_SPECIALTIES.slice(0, 4).map(({ key, slug }) => ({ key, slug }))).toEqual([
      { key: "cardiology", slug: "cardiologue" },
      { key: "general-medicine", slug: "medecin-generaliste" },
      { key: "rehabilitation", slug: "reeducation" },
      { key: "sports-rehabilitation", slug: "reeducation-sportive" },
    ]);
    expect(REVIEWED_SERVICE_CATEGORIES.slice(0, 5).map(({ key, slug }) => ({ key, slug }))).toEqual([
      { key: "care", slug: "soins" },
      { key: "rehabilitation", slug: "reeducation" },
      { key: "assistance", slug: "assistance" },
      { key: "accompaniment", slug: "accompagnement" },
      { key: "transport", slug: "transport" },
    ]);
    expect(REVIEWED_SERVICES.slice(0, 11).map(({ key, slug, categoryKey }) => ({ key, slug, categoryKey }))).toEqual([
      { key: "home-nursing", slug: "infirmier-a-domicile", categoryKey: "care" },
      { key: "home-physiotherapy", slug: "kinesitherapie-a-domicile", categoryKey: "rehabilitation" },
      { key: "home-rehabilitation", slug: "reeducation-a-domicile", categoryKey: "rehabilitation" },
      { key: "elderly-assistance", slug: "aide-personnes-agees", categoryKey: "assistance" },
      { key: "patient-assistance", slug: "assistance-malades", categoryKey: "assistance" },
      { key: "post-operative-accompaniment", slug: "accompagnement-post-operatoire", categoryKey: "accompaniment" },
      { key: "disability-assistance", slug: "assistance-handicap", categoryKey: "assistance" },
      { key: "life-assistance", slug: "auxiliaire-de-vie", categoryKey: "assistance" },
      { key: "night-assistance", slug: "assistance-nuit", categoryKey: "accompaniment" },
      { key: "patient-transport", slug: "transport-patients", categoryKey: "transport" },
      { key: "private-ambulance", slug: "ambulance-privee", categoryKey: "transport" },
    ]);
  });

  it("seeds expanded Morocco professions, doctor and dentist specialties, and clinical services", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});

    const professions = await t.query(api.taxonomies.queries.listActiveProfessions, {});
    expect(professions).toHaveLength(18);
    expect(professions.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "doctor",
        "nurse",
        "physiotherapist",
        "life-assistant",
        "dentist",
        "pharmacist",
        "midwife",
        "psychologist",
        "speech-therapist",
        "nutritionist",
        "optometrist",
        "orthoptist",
        "podiatrist",
        "occupational-therapist",
        "psychomotrician",
        "osteopath",
        "medical-biologist",
        "audioprosthetist",
      ]),
    );

    const byKey = new Map(professions.map((profession) => [profession.key, profession]));
    expect(byKey.get("dentist")).toMatchObject({
      slug: "medecin-dentiste",
      nameFr: "Médecin dentiste",
      nameAr: "طبيب أسنان",
      nameEn: "Dentist",
    });
    expect(byKey.get("pharmacist")).toMatchObject({
      slug: "pharmacien",
      nameFr: "Pharmacien",
      nameAr: "صيدلي",
      nameEn: "Pharmacist",
    });
    expect(byKey.get("midwife")).toMatchObject({
      slug: "sage-femme",
      nameFr: "Sage-femme",
      nameAr: "قابلة",
      nameEn: "Midwife",
    });
    expect(byKey.get("psychologist")).toMatchObject({
      slug: "psychologue",
      nameFr: "Psychologue",
      nameAr: "أخصائي نفسي",
      nameEn: "Psychologist",
    });

    const doctorSpecialties = await t.query(
      api.taxonomies.queries.listSpecialtiesForProfession,
      {
        professionId: byKey.get("doctor")!._id,
        paginationOpts: { cursor: null, numItems: 128 },
      },
    );
    expect(doctorSpecialties.isDone).toBe(true);
    expect(doctorSpecialties.page).toHaveLength(30);
    const doctorSpecialtyKeys = doctorSpecialties.page.map(({ key }) => key);
    expect(doctorSpecialtyKeys).toEqual(
      expect.arrayContaining([
        "cardiology",
        "general-medicine",
        "pediatrics",
        "gynecology-obstetrics",
        "dermatology",
        "ophthalmology",
        "ent",
        "orthopedics-traumatology",
        "psychiatry",
        "neurology",
      ]),
    );
    expect(doctorSpecialtyKeys).not.toContain("orthodontics");

    const dentistSpecialties = await t.query(
      api.taxonomies.queries.listSpecialtiesForProfession,
      {
        professionId: byKey.get("dentist")!._id,
        paginationOpts: { cursor: null, numItems: 128 },
      },
    );
    expect(dentistSpecialties.page.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "general-dentistry",
        "orthodontics",
        "dental-implantology",
        "periodontology",
        "endodontics",
        "pediatric-dentistry",
        "oral-surgery",
        "prosthodontics",
      ]),
    );
    expect(dentistSpecialties.page).toHaveLength(8);

    // Perineal rehabilitation is shared cleanly between physiotherapist and midwife.
    const [midwifeSpecialties, physioSpecialties] = await Promise.all([
      t.query(api.taxonomies.queries.listSpecialtiesForProfession, {
        professionId: byKey.get("midwife")!._id,
        paginationOpts: { cursor: null, numItems: 128 },
      }),
      t.query(api.taxonomies.queries.listSpecialtiesForProfession, {
        professionId: byKey.get("physiotherapist")!._id,
        paginationOpts: { cursor: null, numItems: 128 },
      }),
    ]);
    expect(midwifeSpecialties.page.map(({ key }) => key)).toContain("perineal-rehabilitation");
    expect(physioSpecialties.page.map(({ key }) => key)).toContain("perineal-rehabilitation");

    const serviceCategories = await t.query(
      api.taxonomies.queries.listActiveServiceCategories,
      {},
    );
    expect(serviceCategories).toHaveLength(8);
    expect(serviceCategories.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "care",
        "rehabilitation",
        "assistance",
        "accompaniment",
        "transport",
        "consultations",
        "diagnostics-exams",
        "clinical-procedures",
      ]),
    );

    const categoryByKey = new Map(serviceCategories.map((category) => [category.key, category]));
    const [consultations, diagnostics, procedures] = await Promise.all([
      t.query(api.taxonomies.queries.listServicesByCategory, {
        serviceCategoryId: categoryByKey.get("consultations")!._id,
        paginationOpts: { cursor: null, numItems: 64 },
      }),
      t.query(api.taxonomies.queries.listServicesByCategory, {
        serviceCategoryId: categoryByKey.get("diagnostics-exams")!._id,
        paginationOpts: { cursor: null, numItems: 64 },
      }),
      t.query(api.taxonomies.queries.listServicesByCategory, {
        serviceCategoryId: categoryByKey.get("clinical-procedures")!._id,
        paginationOpts: { cursor: null, numItems: 64 },
      }),
    ]);
    expect(consultations.page.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "in-office-consultation",
        "home-consultation",
        "teleconsultation",
        "medical-follow-up",
        "pediatric-follow-up",
        "pregnancy-follow-up",
        "preventive-checkup",
      ]),
    );
    expect(diagnostics.page.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "ecg",
        "ultrasound",
        "blood-draw-sampling",
        "spirometry",
        "hearing-test",
        "vision-screening",
      ]),
    );
    expect(procedures.page.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "injections-infusions",
        "wound-dressing-care",
        "vaccination",
        "dental-scaling-care",
        "post-operative-care",
      ]),
    );
  });

  it("applies default Moroccan registration rules across regulated and unregulated professions", async () => {
    for (const key of ["doctor", "dentist", "pharmacist"] as const) {
      expect(registrationKeysForProfession({ key })).toEqual(["inpe", "ordreNumber"]);
    }
    for (const key of [
      "nurse",
      "physiotherapist",
      "midwife",
      "speech-therapist",
      "orthoptist",
      "psychomotrician",
      "occupational-therapist",
      "podiatrist",
      "optometrist",
      "audioprosthetist",
      "medical-biologist",
    ] as const) {
      expect(registrationKeysForProfession({ key })).toEqual(["inpe"]);
    }
    for (const key of [
      "life-assistant",
      "psychologist",
      "nutritionist",
      "osteopath",
    ] as const) {
      expect(registrationKeysForProfession({ key })).toEqual([]);
    }
    expect(
      registrationKeysForProfession({
        key: "psychologist",
        registrationNumbers: ["inpe"],
      }),
    ).toEqual(["inpe"]);

    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "registration-defaults");
    await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
    const adminProfessions = await authenticated.query(
      api.taxonomies.queries.listAdminTaxonomies,
      {
        kind: "professions",
        term: "",
        paginationOpts: { cursor: null, numItems: 50 },
      },
    );
    const byKey = new Map(adminProfessions.page.map((row) => [row.key, row]));
    expect(byKey.get("dentist")?.registrationNumbers).toEqual(["inpe", "ordreNumber"]);
    expect(byKey.get("pharmacist")?.registrationNumbers).toEqual(["inpe", "ordreNumber"]);
    expect(byKey.get("midwife")?.registrationNumbers).toEqual(["inpe"]);
    expect(byKey.get("psychologist")?.registrationNumbers).toEqual([]);
  });
});

describe("Admin taxonomy management", () => {
  it("limits catalog and usage reads to taxonomy managers", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "catalog-permission");
    const visitor = await createAuthenticatedCountryUser(t, "no-taxonomy@example.ma");
    const id = await createProfession(authenticated, "catalog-permission");
    const list = { kind: "professions", term: "", paginationOpts: { cursor: null, numItems: 10 } } as const;
    const usage = { entry: { id, kind: "professions" } } as const;
    for (const outsider of [t, visitor.authenticated]) {
      await expect(outsider.query(api.taxonomies.queries.listAdminTaxonomies, list)).rejects.toThrow();
      await expect(outsider.query(api.taxonomies.queries.getAdminTaxonomyUsage, usage)).rejects.toThrow();
    }
    await expect(authenticated.query(api.taxonomies.queries.listAdminTaxonomies, list))
      .resolves.toMatchObject({ page: [{ id }] });
    await expect(authenticated.query(api.taxonomies.queries.getAdminTaxonomyUsage, usage))
      .resolves.toContainEqual({ type: "professionals", total: 0, more: false });
  });

  it("searches all three languages and preserves the public slug through edits", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "catalog-search");
    const fields = {
      key: "custom-rehab",
      slug: "readaptation-personnalisee",
      nameFr: "Réadaptation personnalisée",
      nameAr: "إعادة التأهيل",
      nameEn: "Custom rehabilitation",
      status: "inactive",
      sortOrder: 10,
    } as const;
    const id = await authenticated.mutation(api.taxonomies.mutations.createSpecialty, fields);
    const list = { kind: "specialties", status: "inactive", paginationOpts: { cursor: null, numItems: 10 } } as const;
    for (const term of ["readaptation", "إِعادَة", "REHABILITATION", fields.slug]) {
      await expect(authenticated.query(api.taxonomies.queries.listAdminTaxonomies, { ...list, term }))
        .resolves.toMatchObject({ page: [{ id, ...fields }] });
    }
    const [initial] = (await authenticated.query(api.taxonomies.queries.listAdminTaxonomies, { ...list, term: "" })).page;
    if (!initial) throw new Error("Missing taxonomy record");
    const update = api.taxonomies.mutations.updateSpecialty;
    await authenticated.mutation(update, { specialtyId: id, status: "active", expectedUpdatedAt: initial.updatedAt });
    await expect(t.run((ctx) => ctx.db.get("specialties", id))).resolves.toMatchObject({ sortOrder: 10 });
    await expect(authenticated.mutation(update, {
      specialtyId: id, nameEn: "Conflicting name", expectedUpdatedAt: initial.updatedAt,
    })).rejects.toThrow("TAXONOMY_CHANGED");
    await authenticated.mutation(update, { specialtyId: id, sortOrder: null });
    expect(await t.run((ctx) => ctx.db.get("specialties", id))).not.toHaveProperty("sortOrder");
    await expect(t.query(api.taxonomies.queries.getSpecialtyBySlug, { slug: fields.slug }))
      .resolves.toMatchObject({ _id: id, slug: fields.slug, nameEn: fields.nameEn });
  });

  it("lets managers reactivate a compatibility link and protects it when assigned", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "compatibility-usage");
    const professionId = await createProfession(authenticated, "compatibility");
    const specialtyId = await createSpecialty(authenticated, "compatibility");
    const compatibilityId = await authenticated.mutation(api.taxonomies.mutations.linkProfessionSpecialty, { professionId, specialtyId });
    const revision = async () => {
      const link = await t.run((ctx) => ctx.db.get("professionSpecialties", compatibilityId));
      if (!link) throw new Error("Missing compatibility link");
      return link.updatedAt;
    };
    const update = api.taxonomies.mutations.updateProfessionSpecialtyStatus;
    const startingRevision = await revision();
    await authenticated.mutation(update, { professionSpecialtyId: compatibilityId, status: "inactive", expectedUpdatedAt: startingRevision });
    const list = { professionId, status: "inactive", term: "compatibility", paginationOpts: { cursor: null, numItems: 10 } } as const;
    await expect(authenticated.query(api.taxonomies.queries.listAdminProfessionSpecialties, list))
      .resolves.toMatchObject({ page: [{ id: compatibilityId, status: "inactive" }] });
    await expect(authenticated.mutation(update, { professionSpecialtyId: compatibilityId, status: "active", expectedUpdatedAt: startingRevision }))
      .rejects.toThrow("TAXONOMY_CHANGED");
    await authenticated.mutation(update, { professionSpecialtyId: compatibilityId, status: "active", expectedUpdatedAt: await revision() });
    const professionalId = await authenticated.mutation(api.professionals.mutations.createProfessional, {
      slug: "catalog-test-professional", displayName: "Catalog test professional",
    });
    await authenticated.mutation(api.professionals.relations.assignProfession, { professionalId, professionId, isPrimary: true });
    await authenticated.mutation(api.professionals.relations.assignSpecialty, { professionalId, specialtyId, professionId });
    await expect(authenticated.mutation(update, { professionSpecialtyId: compatibilityId, status: "inactive", expectedUpdatedAt: await revision() }))
      .rejects.toThrow("ACTIVE_PROFESSIONAL_SPECIALTIES");
    await expect(authenticated.mutation(api.taxonomies.mutations.archiveProfessionSpecialty, { professionSpecialtyId: compatibilityId }))
      .rejects.toThrow("ACTIVE_PROFESSIONAL_SPECIALTIES");
    await expect(authenticated.query(api.taxonomies.queries.getAdminTaxonomyUsage, {
      entry: { kind: "professionSpecialties", id: compatibilityId },
    })).resolves.toEqual([{ type: "professionals", total: 1, more: false }]);
  });

  it("protects Company category, service, and equipment references", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "company-references");
    const [companyId, companyCategoryId, serviceId, equipmentTypeId] = await t.run(async (ctx) => {
      function fields(slug: string) {
        return { key: slug, slug, nameFr: slug, nameEn: slug, nameAr: slug, status: "active" as const, updatedAt: 1 };
      }
      const companyId = await ctx.db.insert("companies", {
        slug: "taxonomy-reference-company", displayName: "Taxonomy reference company", profileStatus: "published",
        verificationStatus: "unverified", updatedAt: 1,
      });
      const serviceCategoryId = await ctx.db.insert("serviceCategories", fields("test-service-category"));
      const equipmentCategoryId = await ctx.db.insert("equipmentCategories", fields("test-equipment-category"));
      const companyCategoryId = await ctx.db.insert("companyCategories", fields("test-company-category"));
      const serviceId = await ctx.db.insert("services", { ...fields("test-linked-service"), serviceCategoryId });
      const equipmentTypeId = await ctx.db.insert("equipmentTypes", { ...fields("test-linked-equipment"), equipmentCategoryId });
      await ctx.db.insert("companyCategoryLinks", { companyId, companyCategoryId, isPrimary: true, status: "active", updatedAt: 1 });
      await ctx.db.insert("companyServices", { companyId, serviceId, status: "active", updatedAt: 1 });
      await ctx.db.insert("companyEquipment", {
        companyId, equipmentTypeId, status: "active", updatedAt: 1, offersSale: true, offersRental: false,
        offersDelivery: false, offersInstallation: false, offersMaintenance: false,
      });
      return [companyId, companyCategoryId, serviceId, equipmentTypeId] as const;
    });
    await expect(authenticated.mutation(api.taxonomies.mutations.archiveCompanyCategory, { companyCategoryId }))
      .rejects.toThrow("ACTIVE_COMPANY_CATEGORIES");
    await expect(authenticated.mutation(api.taxonomies.mutations.updateService, { serviceId, status: "inactive" }))
      .rejects.toThrow("ACTIVE_COMPANY_SERVICES");
    await expect(authenticated.mutation(api.taxonomies.mutations.archiveEquipmentType, { equipmentTypeId }))
      .rejects.toThrow("ACTIVE_COMPANY_EQUIPMENT");
    await expect(authenticated.query(api.taxonomies.queries.getAdminTaxonomyUsage, { entry: { kind: "services", id: serviceId } }))
      .resolves.toContainEqual({ type: "companies", total: 1, more: false });
    await expect(t.run((ctx) => ctx.db.query("companyServices").withIndex("by_company", (index) => index.eq("companyId", companyId)).first()))
      .resolves.toMatchObject({ serviceId, status: "active" });
  });

  it("keeps reviewed public URLs and guide discovery links available", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createCountryAdmin(t, "catalog-seo");
    await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
    const template = REVIEWED_EQUIPMENT_TYPES[0];
    const equipment = await t.query(api.taxonomies.queries.getEquipmentTypeBySlug, { slug: template.slug });
    if (!equipment) throw new Error("Missing seeded equipment type");
    await expect(authenticated.mutation(api.taxonomies.mutations.updateEquipmentType, { equipmentTypeId: equipment._id, status: "inactive" }))
      .rejects.toThrow("PROTECTED_PUBLIC_TAXONOMY");
    await expect(t.query(api.taxonomies.queries.getEquipmentTypeBySlug, { slug: template.slug }))
      .resolves.toMatchObject({ _id: equipment._id, slug: template.slug });

    const specialtyId = await createSpecialty(authenticated, "guide-link");
    await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("editorialCategories", {
        stablePublicSlug: "taxonomy-test", status: "active", sortOrder: 0, createdAt: 1, updatedAt: 1,
      });
      const contentId = await ctx.db.insert("editorialContents", {
        stablePublicSlug: "taxonomy-test", role: "standalone", categoryId, featured: false, createdAt: 1, updatedAt: 1,
      });
      await ctx.db.insert("editorialDiscoveryLinks", {
        contentId, relationKey: "specialty-cta", priority: "primary", target: { kind: "specialty", specialtyId },
        sortOrder: 0, createdAt: 1, updatedAt: 1,
      });
    });
    await expect(authenticated.mutation(api.taxonomies.mutations.archiveSpecialty, { specialtyId }))
      .rejects.toThrow("REFERENCED_TAXONOMY");
    await expect(authenticated.query(api.taxonomies.queries.getAdminTaxonomyUsage, { entry: { kind: "specialties", id: specialtyId } }))
      .resolves.toContainEqual({ type: "editorial", total: 1, more: false });
  });
});

/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { sanitizeConsultationFee } from "./practicalValidators";
import { sanitizeRegistrationNumber } from "./registrationValidators";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const fail = (code: string, message: string): never => {
  throw new Error(`${code}: ${message}`);
};

async function signIn(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: authUserId + "|test-session",
    tokenIdentifier: issuer + "|" + authUserId + "|test-session",
  });
  await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return authenticated;
}

async function giveProfession(
  t: TestBackend,
  professionalId: Id<"professionals">,
  key: string,
  registrationNumbers?: ("inpe" | "ordreNumber")[],
) {
  await t.run(async (ctx) => {
    const existing = await ctx.db
      .query("professions")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    const professionId =
      existing?._id ??
      (await ctx.db.insert("professions", {
        key,
        slug: key,
        nameFr: key,
        nameAr: key,
        status: "active",
        updatedAt: Date.now(),
        ...(registrationNumbers ? { registrationNumbers } : {}),
      }));
    await ctx.db.insert("professionalProfessions", {
      professionalId,
      professionId,
      isPrimary: true,
      status: "active",
      updatedAt: Date.now(),
    });
  });
}

describe("consultation fee validation", () => {
  it("accepts whole positive fees and collapses equal ranges", () => {
    expect(sanitizeConsultationFee({ minimum: 200, maximum: 200 }, fail)).toEqual(
      { minimum: 200 },
    );
    expect(sanitizeConsultationFee({ minimum: 200, maximum: 400 }, fail)).toEqual(
      { minimum: 200, maximum: 400 },
    );
    expect(() => sanitizeConsultationFee({ minimum: 0 }, fail)).toThrow();
    expect(() => sanitizeConsultationFee({ minimum: 150.5 }, fail)).toThrow();
    expect(() =>
      sanitizeConsultationFee({ minimum: 400, maximum: 200 }, fail),
    ).toThrow();
  });
});

// The Profile Image and Opening Hours are covered in convex/listingMedia/listingMedia.test.ts.
describe("provider practical details", () => {
  it("lets an owner set and clear the consultation fee", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "owner@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Salma Idrissi", slug: "salma-idrissi" },
    );
    const target = { kind: "professional" as const, id: professionalId };

    await owner.mutation(api.providers.practical.updateProfessionalPracticalDetails, {
      professionalId,
      consultationFee: { minimum: 250 },
    });
    const details = await owner.query(api.providers.practical.getPracticalDetails, { target });
    expect(details.consultationFee).toEqual({ minimum: 250 });

    await owner.mutation(api.providers.practical.updateProfessionalPracticalDetails, {
      professionalId,
      consultationFee: null,
    });
    const cleared = await t.run((ctx) => ctx.db.get("professionals", professionalId));
    expect(cleared?.consultationFee).toBeUndefined();
  });

  it("refuses other users", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "a@example.ma");
    const stranger = await signIn(t, "b@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Owner", slug: "dr-owner" },
    );
    const target = { kind: "professional" as const, id: professionalId };

    await expect(
      stranger.mutation(api.providers.practical.updateProfessionalPracticalDetails, {
        professionalId,
        consultationFee: { minimum: 1 },
      }),
    ).rejects.toThrow();
    await expect(
      stranger.query(api.providers.practical.getPracticalDetails, { target }),
    ).rejects.toThrow();
  });
});

describe("registration numbers", () => {
  it("normalizes valid numbers and rejects malformed ones", () => {
    expect(sanitizeRegistrationNumber("inpe", " 123 456 789 ", fail)).toBe(
      "123456789",
    );
    expect(sanitizeRegistrationNumber("ice", "001 525 484 000 086", fail)).toBe(
      "001525484000086",
    );
    expect(
      sanitizeRegistrationNumber("rcNumber", "  123456   Casablanca ", fail),
    ).toBe("123456 Casablanca");
    expect(sanitizeRegistrationNumber("ordreNumber", "CNOM/12-345", fail)).toBe(
      "CNOM/12-345",
    );
    expect(() => sanitizeRegistrationNumber("ice", "12345", fail)).toThrow();
    expect(() => sanitizeRegistrationNumber("inpe", "12AB5678", fail)).toThrow();
    expect(() =>
      sanitizeRegistrationNumber("ordreNumber", "<script>", fail),
    ).toThrow();
  });

  it("saves, publishes, deduplicates and clears an INPE", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "inpe-owner@example.ma");
    const other = await signIn(t, "inpe-other@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Inpe", slug: "dr-inpe" },
    );
    const { professionalId: otherId } = await other.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Copy", slug: "dr-copy" },
    );

    await giveProfession(t, professionalId, "doctor");
    await giveProfession(t, otherId, "doctor");
    await owner.mutation(api.providers.practical.updateProfessionalRegistration, {
      professionalId,
      inpe: "123 456 789",
      ordreNumber: "  ",
    });
    const saved = await t.run((ctx) => ctx.db.get("professionals", professionalId));
    expect(saved?.inpe).toBe("123456789");
    expect(saved?.ordreNumber).toBeUndefined();

    await expect(
      other.mutation(api.providers.practical.updateProfessionalRegistration, {
        professionalId: otherId,
        inpe: "123456789",
        ordreNumber: null,
      }),
    ).rejects.toThrow(/already declared/);

    await owner.mutation(api.providers.practical.updateProfessionalRegistration, {
      professionalId,
      inpe: null,
      ordreNumber: null,
    });
    const cleared = await t.run((ctx) => ctx.db.get("professionals", professionalId));
    expect(cleared?.inpe).toBeUndefined();
  });

  it("locks the numbers of a verified listing", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "ice-owner@example.ma");
    const { companyId } = await owner.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas Santé", slug: "atlas-sante" },
    );
    await owner.mutation(api.providers.practical.updateCompanyRegistration, {
      companyId,
      ice: "001525484000086",
      rcNumber: "123456 Casablanca",
    });
    await t.run((ctx) =>
      ctx.db.patch("companies", companyId, { verificationStatus: "company_verified" }),
    );

    // Re-saving the checked values is allowed; changing them is not.
    await owner.mutation(api.providers.practical.updateCompanyRegistration, {
      companyId,
      ice: "001 525 484 000 086",
      rcNumber: "123456 Casablanca",
    });
    await expect(
      owner.mutation(api.providers.practical.updateCompanyRegistration, {
        companyId,
        ice: "999999999999999",
        rcNumber: "123456 Casablanca",
      }),
    ).rejects.toThrow(/verified listing/);

    const details = await owner.query(api.providers.practical.getPracticalDetails, {
      target: { kind: "company", id: companyId },
    });
    expect(details.registration).toMatchObject({
      ice: "001525484000086",
      rcNumber: "123456 Casablanca",
      locked: true,
    });
  });

  it("offers only the numbers the professions use", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "scope@example.ma");
    const create = async (slug: string) =>
      (
        await owner.mutation(
          api.professionals.selfService.createMyProfessionalProfile,
          { displayName: "Pro " + slug, slug },
        )
      ).professionalId;
    const details = async (id: Id<"professionals">) =>
      (
        await owner.query(api.providers.practical.getPracticalDetails, {
          target: { kind: "professional", id },
        })
      ).registration.applicable;

    const unassigned = await create("pro-none");
    const assistant = await create("pro-assistant");
    const nurse = await create("pro-nurse");
    const custom = await create("pro-custom");
    await giveProfession(t, assistant, "life-assistant");
    await giveProfession(t, nurse, "nurse");
    // An admin choice overrides the built-in default for the key.
    await giveProfession(t, custom, "midwife", ["ordreNumber"]);

    expect(await details(unassigned)).toEqual([]);
    expect(await details(assistant)).toEqual([]);
    expect(await details(nurse)).toEqual(["inpe"]);
    expect(await details(custom)).toEqual(["ordreNumber"]);

    await expect(
      owner.mutation(api.providers.practical.updateProfessionalRegistration, {
        professionalId: assistant,
        inpe: "123456789",
        ordreNumber: null,
      }),
    ).rejects.toThrow(/does not apply/);
    await expect(
      owner.mutation(api.providers.practical.updateProfessionalRegistration, {
        professionalId: nurse,
        inpe: "123456789",
        ordreNumber: "ORD-1",
      }),
    ).rejects.toThrow(/does not apply/);
    await owner.mutation(api.providers.practical.updateProfessionalRegistration, {
      professionalId: nurse,
      inpe: "123456789",
      ordreNumber: null,
    });
  });
});

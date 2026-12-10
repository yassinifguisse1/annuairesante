/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import {
  sanitizeConsultationFee,
  sanitizeOpeningHours,
} from "./practicalValidators";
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

async function storeImage(t: TestBackend, type = "image/png", bytes = 64) {
  return await t.run((ctx) =>
    ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })),
  );
}

describe("practical detail validation", () => {
  it("orders days and ranges and drops closed days", () => {
    expect(
      sanitizeOpeningHours(
        {
          days: [
            { day: "saturday", ranges: [{ opens: "09:00", closes: "13:00" }] },
            { day: "sunday", ranges: [] },
            {
              day: "monday",
              ranges: [
                { opens: "15:00", closes: "19:00" },
                { opens: "08:30", closes: "12:30" },
              ],
            },
          ],
        },
        fail,
      ),
    ).toEqual({
      days: [
        {
          day: "monday",
          ranges: [
            { opens: "08:30", closes: "12:30" },
            { opens: "15:00", closes: "19:00" },
          ],
        },
        { day: "saturday", ranges: [{ opens: "09:00", closes: "13:00" }] },
      ],
    });
  });

  it("rejects malformed, reversed, overlapping and duplicate schedules", () => {
    const one = (opens: string, closes: string) => ({
      days: [{ day: "monday" as const, ranges: [{ opens, closes }] }],
    });
    expect(() => sanitizeOpeningHours(one("9:00", "12:00"), fail)).toThrow();
    expect(() => sanitizeOpeningHours(one("24:00", "25:00"), fail)).toThrow();
    expect(() => sanitizeOpeningHours(one("18:00", "09:00"), fail)).toThrow();
    expect(() =>
      sanitizeOpeningHours(
        {
          days: [
            {
              day: "monday",
              ranges: [
                { opens: "08:00", closes: "13:00" },
                { opens: "12:00", closes: "18:00" },
              ],
            },
          ],
        },
        fail,
      ),
    ).toThrow(/overlap/);
    expect(() =>
      sanitizeOpeningHours(
        {
          days: [
            { day: "monday", ranges: [{ opens: "08:00", closes: "12:00" }] },
            { day: "monday", ranges: [{ opens: "14:00", closes: "18:00" }] },
          ],
        },
        fail,
      ),
    ).toThrow(/once/);
  });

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

describe("provider practical details", () => {
  it("lets an owner set and remove a photo, hours and fee", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "owner@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Salma Idrissi", slug: "salma-idrissi" },
    );
    const target = { kind: "professional" as const, id: professionalId };

    const first = await storeImage(t);
    await owner.mutation(api.providers.practical.setProfileImage, {
      target,
      storageId: first,
      contentType: "image/png",
    });
    const second = await storeImage(t, "image/webp");
    await owner.mutation(api.providers.practical.setProfileImage, {
      target,
      storageId: second,
      contentType: "image/webp",
    });
    // Replacing the image deletes the previous file.
    expect(await t.run((ctx) => ctx.storage.getUrl(first))).toBeNull();

    await owner.mutation(
      api.providers.practical.updateProfessionalPracticalDetails,
      {
        professionalId,
        openingHours: {
          days: [{ day: "monday", ranges: [{ opens: "09:00", closes: "17:00" }] }],
        },
        consultationFee: { minimum: 250 },
      },
    );

    const details = await owner.query(api.providers.practical.getPracticalDetails, {
      target,
    });
    expect(details.imageUrl).toEqual(expect.any(String));
    expect(details.openingHours?.days).toHaveLength(1);
    expect(details.consultationFee).toEqual({ minimum: 250 });

    await owner.mutation(api.providers.practical.removeProfileImage, { target });
    await owner.mutation(
      api.providers.practical.updateProfessionalPracticalDetails,
      { professionalId, openingHours: null, consultationFee: null },
    );
    const cleared = await t.run((ctx) => ctx.db.get("professionals", professionalId));
    expect(cleared?.photoStorageId).toBeUndefined();
    expect(cleared?.openingHours).toBeUndefined();
    expect(cleared?.consultationFee).toBeUndefined();
    expect(await t.run((ctx) => ctx.storage.getUrl(second))).toBeNull();
  });

  it("rejects non-image uploads and deletes them", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "logo@example.ma");
    const { companyId } = await owner.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas Médical", slug: "atlas-medical" },
    );
    const pdf = await storeImage(t, "application/pdf");
    expect(
      await owner.mutation(api.providers.practical.setProfileImage, {
        target: { kind: "company", id: companyId },
        storageId: pdf,
        contentType: "application/pdf",
      }),
    ).toBe("rejected");
    const big = await storeImage(t, "image/png", 3 * 1024 * 1024 + 1);
    expect(
      await owner.mutation(api.providers.practical.setProfileImage, {
        target: { kind: "company", id: companyId },
        storageId: big,
        contentType: "image/png",
      }),
    ).toBe("rejected");
    expect(await t.run((ctx) => ctx.storage.getUrl(big))).toBeNull();
    expect(await t.run((ctx) => ctx.storage.getUrl(pdf))).toBeNull();
  });

  it("refuses other users and another profile's image", async () => {
    const t = createConvexTest(schema);
    const owner = await signIn(t, "a@example.ma");
    const stranger = await signIn(t, "b@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Owner", slug: "dr-owner" },
    );
    const { professionalId: otherId } = await stranger.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Stranger", slug: "dr-stranger" },
    );
    const target = { kind: "professional" as const, id: professionalId };

    await expect(
      stranger.mutation(api.providers.practical.generateProfileImageUploadUrl, {
        target,
      }),
    ).rejects.toThrow();
    await expect(
      stranger.mutation(
        api.providers.practical.updateProfessionalPracticalDetails,
        { professionalId, openingHours: null, consultationFee: { minimum: 1 } },
      ),
    ).rejects.toThrow();
    await expect(
      stranger.query(api.providers.practical.getPracticalDetails, { target }),
    ).rejects.toThrow();

    const image = await storeImage(t);
    await owner.mutation(api.providers.practical.setProfileImage, {
      target,
      storageId: image,
      contentType: "image/png",
    });
    await expect(
      stranger.mutation(api.providers.practical.setProfileImage, {
        target: { kind: "professional", id: otherId },
        storageId: image,
        contentType: "image/png",
      }),
    ).rejects.toThrow(/another profile/);
    // The owner's image survives the attempt.
    expect(await t.run((ctx) => ctx.storage.getUrl(image))).not.toBeNull();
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

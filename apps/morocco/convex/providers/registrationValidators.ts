/**
 * Official registration numbers a provider can declare on its profile.
 * Moroccan identifiers, so they stay inside this Country Application:
 * - INPE: Identifiant National des Professionnels de Santé (digits)
 * - Ordre: membership number with the professional order
 * - ICE: Identifiant Commun de l'Entreprise (15 digits)
 * - RC: Registre de Commerce number, usually followed by the court city
 * Pure helpers only, so they run in queries, mutations, tests and the UI.
 */

import { v } from "convex/values";

export const PROFESSIONAL_REGISTRATION_KEYS = ["inpe", "ordreNumber"] as const;
export const COMPANY_REGISTRATION_KEYS = ["ice", "rcNumber"] as const;

export type ProfessionalRegistrationKey =
  (typeof PROFESSIONAL_REGISTRATION_KEYS)[number];
export type CompanyRegistrationKey = (typeof COMPANY_REGISTRATION_KEYS)[number];
export type RegistrationKey =
  | ProfessionalRegistrationKey
  | CompanyRegistrationKey;

export const professionalRegistrationKeyValidator = v.union(
  v.literal("inpe"),
  v.literal("ordreNumber"),
);

/**
 * Starting point for professions an admin has not configured yet. Only
 * regulated professions carry an INPE or an Order membership; an admin can
 * override this per profession in the catalogue.
 */
const DEFAULT_PROFESSION_REGISTRATION: Readonly<
  Record<string, readonly ProfessionalRegistrationKey[]>
> = {
  doctor: ["inpe", "ordreNumber"],
  dentist: ["inpe", "ordreNumber"],
  pharmacist: ["inpe", "ordreNumber"],
  nurse: ["inpe"],
  physiotherapist: ["inpe"],
  midwife: ["inpe"],
  "speech-therapist": ["inpe"],
  orthoptist: ["inpe"],
  psychomotrician: ["inpe"],
  "occupational-therapist": ["inpe"],
  podiatrist: ["inpe"],
  optometrist: ["inpe"],
  audioprosthetist: ["inpe"],
  "medical-biologist": ["inpe"],
};

export function registrationKeysForProfession(profession: {
  key: string;
  registrationNumbers?: readonly ProfessionalRegistrationKey[];
}): readonly ProfessionalRegistrationKey[] {
  return (
    profession.registrationNumbers ??
    DEFAULT_PROFESSION_REGISTRATION[profession.key] ??
    []
  );
}

/** Numbers that apply to someone practising all of these professions. */
export function registrationKeysForProfessions(
  professions: readonly Parameters<typeof registrationKeysForProfession>[0][],
): ProfessionalRegistrationKey[] {
  const keys = new Set(professions.flatMap(registrationKeysForProfession));
  return PROFESSIONAL_REGISTRATION_KEYS.filter((key) => keys.has(key));
}

type Fail = (code: string, message: string) => never;

const DIGITS_ONLY = /^\d+$/;
const REFERENCE = /^[\p{L}\p{N}][\p{L}\p{N} ./-]*$/u;

const RULES: Record<
  RegistrationKey,
  { kind: "digits"; min: number; max: number } | { kind: "reference"; max: number }
> = {
  inpe: { kind: "digits", min: 6, max: 12 },
  ordreNumber: { kind: "reference", max: 30 },
  ice: { kind: "digits", min: 15, max: 15 },
  rcNumber: { kind: "reference", max: 60 },
};

/**
 * Normalizes a registration number: digits-only identifiers lose spaces,
 * references collapse whitespace. Rejects anything outside the rule.
 */
export function sanitizeRegistrationNumber(
  key: RegistrationKey,
  value: string,
  fail: Fail,
): string {
  const rule = RULES[key];
  if (rule.kind === "digits") {
    const digits = value.replaceAll(/[\s.-]/g, "");
    if (
      !DIGITS_ONLY.test(digits) ||
      digits.length < rule.min ||
      digits.length > rule.max
    ) {
      fail(
        "INVALID_REGISTRATION_NUMBER",
        rule.min === rule.max
          ? `${key} must contain exactly ${rule.min} digits.`
          : `${key} must contain between ${rule.min} and ${rule.max} digits.`,
      );
    }
    return digits;
  }
  const text = value.trim().replaceAll(/\s+/g, " ");
  if (text.length === 0 || text.length > rule.max || !REFERENCE.test(text)) {
    fail(
      "INVALID_REGISTRATION_NUMBER",
      `${key} must be at most ${rule.max} letters, digits, spaces, dots, slashes or dashes.`,
    );
  }
  return text;
}

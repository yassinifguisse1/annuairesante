import { countryConfig } from "../../config/country";
import { E164_PATTERN, normalizePhoneNumber, normalizeWebsiteUrl } from "../../lib/phone";
import type { ProviderContactType } from "./validators";

export const MAXIMUM_PROVIDER_CONTACT_VALUE_LENGTH = 320;

export const PHONE_PATTERN = E164_PATTERN;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ValidationFailure = (code: string, message: string) => never;

export function isSafeProviderContactValue(
  type: ProviderContactType,
  value: string,
): boolean {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAXIMUM_PROVIDER_CONTACT_VALUE_LENGTH
  ) {
    return false;
  }
  if (type === "phone" || type === "whatsapp") {
    return PHONE_PATTERN.test(trimmed);
  }
  if (type === "email") {
    return EMAIL_PATTERN.test(trimmed) && !trimmed.includes(" ");
  }
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

export function sanitizeProviderWebsiteUrl(
  value: string,
  fail: ValidationFailure,
): string {
  // A website typed without a scheme (`www.clinique.ma`) gets `https://`.
  const normalized = normalizeWebsiteUrl(value);
  let parsed: URL;
  try {
    parsed = new URL(normalized ?? value);
  } catch {
    fail("INVALID_WEBSITE_URL", "Website must be a valid HTTP or HTTPS URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    fail(
      "UNSAFE_WEBSITE_URL",
      "Website URLs must use http or https. Unsafe schemes are rejected.",
    );
  }
  if (parsed.username !== "" || parsed.password !== "") {
    fail("UNSAFE_WEBSITE_URL", "Website URLs must not include credentials.");
  }

  return parsed.toString();
}

export function sanitizeProviderContactValue(
  type: ProviderContactType,
  value: string,
  fail: ValidationFailure,
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAXIMUM_PROVIDER_CONTACT_VALUE_LENGTH
  ) {
    fail(
      "INVALID_CONTACT_VALUE",
      `${type} must contain between 1 and ${MAXIMUM_PROVIDER_CONTACT_VALUE_LENGTH} characters.`,
    );
  }

  if (type === "phone" || type === "whatsapp") {
    // National (`06 61 23 45 67`) and `00` forms are stored as E.164.
    const phone = normalizeProviderPhone(trimmed);
    if (phone === null) {
      fail(
        "INVALID_PHONE",
        "Enter a valid phone number, for example 06 61 23 45 67 or +212 6 61 23 45 67.",
      );
    }
    return phone;
  }

  if (type === "email") {
    if (!EMAIL_PATTERN.test(trimmed) || trimmed.includes(" ")) {
      fail("INVALID_EMAIL", "Email address is not valid.");
    }
    return trimmed;
  }

  return sanitizeProviderWebsiteUrl(trimmed, fail);
}

/** Reads a typed phone number as E.164 with the Country's phone prefix. */
export function normalizeProviderPhone(value: string): string | null {
  return normalizePhoneNumber(value, {
    phonePrefix: countryConfig.phonePrefix,
    nationalNumberLength: countryConfig.phoneNationalNumberLength,
  });
}

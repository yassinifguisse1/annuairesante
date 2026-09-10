import type { ProviderContactType } from "./validators";

export const MAXIMUM_PROVIDER_CONTACT_VALUE_LENGTH = 320;

const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ValidationFailure = (code: string, message: string) => never;

export function sanitizeProviderWebsiteUrl(
  value: string,
  fail: ValidationFailure,
): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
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
    if (!PHONE_PATTERN.test(trimmed)) {
      fail(
        "INVALID_PHONE",
        "Phone and WhatsApp numbers must use international E.164 format.",
      );
    }
    return trimmed;
  }

  if (type === "email") {
    if (!EMAIL_PATTERN.test(trimmed) || trimmed.includes(" ")) {
      fail("INVALID_EMAIL", "Email address is not valid.");
    }
    return trimmed;
  }

  return sanitizeProviderWebsiteUrl(trimmed, fail);
}

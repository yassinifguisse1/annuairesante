import { EMAIL_PATTERN, normalizeProviderPhone } from "../providers/contactValidation";
import { leadError } from "./helpers";

/**
 * Pure server-side validation/normalization for a public Lead submission
 * (Step 10.2). No React or ctx dependency, so it is unit-testable and reused by
 * the `submitPublicLead` mutation. All bounds are server-authoritative — HTML
 * input validation is never trusted.
 */

export const MAXIMUM_LEAD_CONTACT_NAME_LENGTH = 160;
export const MAXIMUM_LEAD_EMAIL_LENGTH = 254;
export const MAXIMUM_LEAD_PHONE_LENGTH = 32;
export const MAXIMUM_LEAD_MESSAGE_LENGTH = 4_000;
export const LEAD_SUBMISSION_TOKEN_MIN_LENGTH = 8;
export const LEAD_SUBMISSION_TOKEN_MAX_LENGTH = 128;

// Fixed-window abuse limits. Kept intentionally conservative but generous enough
// for legitimate use. Documented in convex/README.md.
export const LEAD_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const LEAD_RATE_LIMIT_PER_ACCOUNT = 5; // per authenticated CountryUser / window
export const LEAD_TARGET_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const LEAD_RATE_LIMIT_PER_TARGET = 30; // new leads per target / window
// Per network address and target, well below the target limit, so one sender
// cannot use up the allowance every other visitor shares.
export const LEAD_SENDER_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const LEAD_RATE_LIMIT_PER_SENDER = 5; // new leads per sender and target / window
// Visitor confirmation emails per typed address (the address may not be the visitor's).
export const LEAD_CONFIRMATION_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const LEAD_CONFIRMATION_LIMIT_PER_ADDRESS = 3;

function collapseWhitespace(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

function stripControlCharacters(value: string): string {
  // Remove C0/C1 control characters except normal whitespace handled elsewhere.
  return value.replaceAll(/[\u0000-\u001F\u007F-\u009F]/g, "");
}

export function normalizeContactName(value: string): string {
  const name = collapseWhitespace(stripControlCharacters(value));
  if (name.length === 0 || name.length > MAXIMUM_LEAD_CONTACT_NAME_LENGTH) {
    leadError(
      "INVALID_LEAD_CONTACT_NAME",
      `A name between 1 and ${MAXIMUM_LEAD_CONTACT_NAME_LENGTH} characters is required.`,
    );
  }
  return name;
}

export function normalizeMessage(value: string): string {
  const message = stripControlCharacters(value).trim();
  if (message.length === 0 || message.length > MAXIMUM_LEAD_MESSAGE_LENGTH) {
    leadError(
      "INVALID_LEAD_MESSAGE",
      `A message between 1 and ${MAXIMUM_LEAD_MESSAGE_LENGTH} characters is required.`,
    );
  }
  return message;
}

export function normalizeOptionalEmail(
  value: string | undefined,
): { display: string; normalized: string } | undefined {
  if (value === undefined) return undefined;
  const display = value.trim();
  if (display.length === 0) return undefined;
  if (
    display.length > MAXIMUM_LEAD_EMAIL_LENGTH ||
    display.includes(" ") ||
    !EMAIL_PATTERN.test(display)
  ) {
    leadError("INVALID_LEAD_EMAIL", "A valid email address is required.");
  }
  return { display, normalized: display.toLowerCase() };
}

export function normalizeOptionalPhone(
  value: string | undefined,
): string | undefined {
  if (value === undefined) return undefined;
  if (value.trim().length === 0) return undefined;
  // National Moroccan forms are normalized to E.164; valid foreign numbers stay valid.
  const phone = value.length > MAXIMUM_LEAD_PHONE_LENGTH * 2 ? null : normalizeProviderPhone(value);
  if (phone === null || phone.length > MAXIMUM_LEAD_PHONE_LENGTH) {
    leadError(
      "INVALID_LEAD_PHONE",
      "A valid phone number (e.g. 06 61 23 45 67) is required.",
    );
  }
  return phone;
}

export function assertContactChannel(
  email: string | undefined,
  phone: string | undefined,
) {
  if (email === undefined && phone === undefined) {
    leadError(
      "LEAD_CONTACT_CHANNEL_REQUIRED",
      "Provide at least an email address or a phone number.",
    );
  }
}

export function normalizeSubmissionToken(value: string): string {
  const token = value.trim();
  if (
    token.length < LEAD_SUBMISSION_TOKEN_MIN_LENGTH ||
    token.length > LEAD_SUBMISSION_TOKEN_MAX_LENGTH ||
    !/^[A-Za-z0-9_-]+$/.test(token)
  ) {
    leadError(
      "INVALID_LEAD_SUBMISSION_TOKEN",
      "A valid submission token is required.",
    );
  }
  return token;
}

/**
 * The network a request comes from, for rate limiting. One IPv6 customer
 * controls a whole /64, so IPv6 addresses are reduced to that prefix;
 * IPv4-mapped addresses count as their IPv4 address.
 */
export function senderNetwork(ip: string): string {
  const address = ip.trim().toLowerCase();
  if (!address.includes(":")) return address;
  const mapped = /:ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address)?.[1];
  if (mapped !== undefined) return mapped;
  const [head = "", tail] = address.split("::");
  const groups = head === "" ? [] : head.split(":");
  if (tail !== undefined) {
    const tailGroups = tail === "" ? [] : tail.split(":");
    while (groups.length + tailGroups.length < 8) groups.push("0");
    groups.push(...tailGroups);
  }
  const prefix = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ""));
  // Reserved all-zero prefixes (loopback, hex IPv4-mapped) do not name one customer.
  if (prefix.every((group) => group === "0")) return address;
  return `${prefix.join(":")}::/64`;
}

/**
 * Non-semantic honeypot form field name. Must NOT use autofill-prone names
 * such as `website`, `url`, `homepage`, `email`, or `phone`. Keep in sync with
 * `lib/lead-honeypot.ts` and the Lead contact form. A filled honeypot does not
 * reject the submission: the Lead is stored as suspected spam and hidden from
 * the Provider until an administrator reviews it (`lib/lead-spam.ts`).
 */
export const LEAD_HONEYPOT_FIELD_NAME = "hp_chk" as const;

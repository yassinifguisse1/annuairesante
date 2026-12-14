/**
 * Phone and website normalization for contact values typed by people.
 *
 * Kept in the Country Application rather than a shared package: the national
 * dialling rules applied here (a trunk `0` before the national number, the
 * `00` international prefix) hold for Morocco but not for every country, so
 * the helper is not country-neutral even though it takes the prefix as input.
 *
 * Pure and dependency-free so the Convex backend, the browser forms and the
 * node test runner can all import it.
 */

/** E.164: a `+`, then 7 to 15 digits, never starting with 0. */
export const E164_PATTERN = /^\+[1-9]\d{6,14}$/;

/**
 * The Country's dialling facts, from Country Configuration. A bare string is
 * the prefix alone. With `nationalNumberLength`, a number of this Country must
 * have exactly that many digits after the prefix (Morocco: 9).
 */
export type PhoneRules = string | { phonePrefix: string; nationalNumberLength?: number };

function readRules(rules: PhoneRules) {
  return typeof rules === "string" ? { phonePrefix: rules, nationalNumberLength: undefined } : rules;
}

const SEPARATORS = /[\s().\-/  ]/g;

/**
 * Normalizes a phone number to E.164 using the Country's prefix (for example
 * `+212`). Accepts the forms people type:
 *
 * - national: `0661234567`, `06 61 23 45 67`, `06.61.23.45.67`
 * - international: `+212 661 234 567`, `+212 (0)6 61 23 45 67`, `+212 0661234567`
 * - `00` prefix: `00212661234567`
 * - prefix without `+`: `212661234567`
 *
 * A valid number of another country (`+33…`, `0033…`) is kept as it is.
 * Returns `null` when the value cannot be read as a phone number.
 */
export function normalizePhoneNumber(value: string, rules: PhoneRules): string | null {
  const { phonePrefix, nationalNumberLength } = readRules(rules);
  const prefixDigits = phonePrefix.replace(/^\+/, "");
  let compact = value.trim().replace(SEPARATORS, "");
  if (compact.length === 0 || compact.length > 32) return null;
  if (compact.startsWith("00")) compact = `+${compact.slice(2)}`;
  else if (/^0\d+$/.test(compact)) compact = `+${prefixDigits}${compact.slice(1)}`;
  else if (/^\d+$/.test(compact) && compact.startsWith(prefixDigits)) compact = `+${compact}`;
  if (!compact.startsWith("+")) return null;
  // `+212 0661…` and `+212 (0)661…`: the trunk 0 is dropped after the country code.
  const nationalPrefix = `+${prefixDigits}0`;
  if (compact.startsWith(nationalPrefix)) compact = `+${prefixDigits}${compact.slice(nationalPrefix.length)}`;
  if (!E164_PATTERN.test(compact)) return null;
  if (nationalNumberLength !== undefined && compact.startsWith(phonePrefix) &&
      compact.length - phonePrefix.length !== nationalNumberLength) return null;
  return compact;
}

/** True when the normalized number belongs to the Country of `phonePrefix`. */
export function isCountryPhoneNumber(e164: string, rules: PhoneRules) {
  return e164.startsWith(readRules(rules).phonePrefix);
}

/** `wa.me` link for an E.164 number, or `null` when it is not one. */
export function whatsappLink(e164: string): string | null {
  return E164_PATTERN.test(e164) ? `https://wa.me/${e164.slice(1)}` : null;
}

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

/**
 * Normalizes a website typed by a person. A value without a scheme
 * (`www.clinique.ma`, `clinique.ma/contact`) gets `https://`. Only http and
 * https URLs without credentials are accepted; anything else returns `null`.
 * A host without a dot is refused when the scheme was added, so a stray word
 * never becomes a link.
 */
export function normalizeWebsiteUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed)) return null;
  // `host:port` would read as a scheme; treat it as a bare host.
  const bare = !SCHEME.test(trimmed) || /^[^:/]+\.[^:/]+:\d+/.test(trimmed);
  let parsed: URL;
  try {
    parsed = new URL(bare ? `https://${trimmed.replace(/^\/+/, "")}` : trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (bare && !parsed.hostname.includes(".")) return null;
  return parsed.toString();
}

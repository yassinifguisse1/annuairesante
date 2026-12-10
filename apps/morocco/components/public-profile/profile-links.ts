/** Anchor of the lead form on public profile pages. */
export const PROFILE_FORM_ID = "contact-form";

export function whatsappHref(value: string) {
  return `https://wa.me/${value.replaceAll(/\D/g, "")}`;
}

/**
 * Groups a phone number for reading. Numbers that do not match a known shape
 * are returned unchanged rather than guessed at.
 */
export function formatPhoneNumber(value: string): string {
  const compact = value.replaceAll(/[\s.\-()]/g, "");
  const international = /^(?:\+|00)212(\d{9})$/.exec(compact);
  const national = /^0(\d{9})$/.exec(compact);
  const digits = international?.[1] ?? national?.[1];
  if (!digits) return value.trim();
  const groups = `${digits.slice(0, 1)} ${digits.slice(1, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;
  return international ? `+212 ${groups}` : `0${groups}`;
}

export function websiteLabel(value: string): string {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, "")}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return value;
  }
}

/** "200 MAD" or "200 – 400 MAD", localized, without decimals. */
export function formatConsultationFee(
  fee: { minimum: number; maximum?: number },
  locale: string,
  currency: string,
): string {
  // formatRange is in every supported runtime but not in this TS lib target.
  const format = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }) as Intl.NumberFormat & { formatRange(start: number, end: number): string };
  return fee.maximum === undefined
    ? format.format(fee.minimum)
    : format.formatRange(fee.minimum, fee.maximum);
}

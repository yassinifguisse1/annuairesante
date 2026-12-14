/**
 * Server-side spam signals for public Lead submissions. A signal never drops a Lead: it is stored
 * as "suspected" for administrator review. Only a filled honeypot hides it from the Provider until
 * an administrator clears it.
 */
export const leadSpamSignals = ["honeypot", "links", "high_volume"] as const;
export type LeadSpamSignal = (typeof leadSpamSignals)[number];

export const leadSpamStates = ["suspected", "spam", "not_spam"] as const;
export type LeadSpamState = (typeof leadSpamStates)[number];

export const leadSpamFilters = ["clean", "suspected", "spam"] as const;
export type LeadSpamFilter = (typeof leadSpamFilters)[number];

/** Links allowed in a message before it counts as link spam; any link in the name counts. */
export const LEAD_LINK_LIMIT = 1;
export const MAXIMUM_SPAM_REASON_LENGTH = 500;

const LINK_PATTERN = /(?:https?:\/\/|www\.)[^\s]+|\b[a-z0-9-]+\.(?:com|net|org|info|xyz|top|ru|cn|ma|fr|io|biz|click|link|site|online)(?:\/[^\s]*)?\b/giu;

export function countLinks(text: string) {
  return text.match(LINK_PATTERN)?.length ?? 0;
}

export function detectLeadSpamSignals(input: {
  honeypot: string | undefined;
  contactName: string;
  message: string;
  /** Submissions counted in the current rate-limit windows, including this one, with their limits. */
  rates: ReadonlyArray<{ count: number; limit: number }>;
}): LeadSpamSignal[] {
  const signals: LeadSpamSignal[] = [];
  if ((input.honeypot ?? "").trim().length > 0) signals.push("honeypot");
  if (countLinks(input.contactName) > 0 || countLinks(input.message) > LEAD_LINK_LIMIT) signals.push("links");
  if (input.rates.some(({ count, limit }) => count > Math.ceil(limit / 2))) signals.push("high_volume");
  return signals;
}

/** A suspected Lead stays visible to its Provider unless the honeypot was filled. */
export function hidesLeadFromProvider(signals: readonly LeadSpamSignal[]) {
  return signals.includes("honeypot");
}

export function resolveLeadSpamFilter(value: string | null | undefined): LeadSpamFilter {
  return (leadSpamFilters as readonly string[]).includes(value ?? "") ? value as LeadSpamFilter : "clean";
}

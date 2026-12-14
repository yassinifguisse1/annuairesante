/**
 * Morocco legal facts shown on the legal notice, privacy notice, terms of use
 * and cookie policy pages, and in the account suspension notice.
 *
 * OWNER: fill these in here, in one place. Every value the owner has not
 * provided yet is an explicit `{ status: "placeholder" }`. Never replace a
 * placeholder with an invented value: a placeholder renders a visible
 * "to be completed" marker outside production and is left out in production.
 *
 * Provide a value like this:
 *   publisherName: provided("Exemple SARL"),
 *   cndpFiling: provided({ kind: "declaration", reference: "D-XXX-2026" }),
 *
 * This module stays free of `@/` imports so the node test runner can load it.
 */

export type LegalFact<Value = string> =
  | { readonly status: "placeholder" }
  | { readonly status: "provided"; readonly value: Value };

/** CNDP (Commission Nationale de contrôle de la protection des Données à caractère Personnel) filing under Law 09-08. */
export type CndpFiling = {
  readonly kind: "declaration" | "authorization";
  /** Receipt / authorization number issued by the CNDP. */
  readonly reference: string;
};

export type LegalConfig = {
  /** Legal name of the company or person publishing the site. */
  readonly publisherName: LegalFact;
  /** Legal form, e.g. SARL, SA, auto-entrepreneur. */
  readonly legalForm: LegalFact;
  /** Registered office address. */
  readonly registeredAddress: LegalFact;
  /** Registre du Commerce number (with the court / city). */
  readonly commercialRegisterNumber: LegalFact;
  /** Identifiant Commun de l'Entreprise. */
  readonly ice: LegalFact;
  /** Publication director (directeur de la publication). */
  readonly publicationDirector: LegalFact;
  /** General contact e-mail address. */
  readonly contactEmail: LegalFact;
  /** E-mail address for personal data requests (access, rectification, deletion, objection). */
  readonly dataRightsEmail: LegalFact;
  /** CNDP declaration or authorization for the processing described in the privacy notice. */
  readonly cndpFiling: LegalFact<CndpFiling>;
  /** Hosting provider name and address, as required in the legal notice. */
  readonly hostingProvider: LegalFact;
};

export const placeholder = { status: "placeholder" } as const;

export function provided<Value>(value: Value): LegalFact<Value> {
  return { status: "provided", value };
}

export const legalConfig: LegalConfig = {
  publisherName: placeholder,
  legalForm: placeholder,
  registeredAddress: placeholder,
  commercialRegisterNumber: placeholder,
  ice: placeholder,
  publicationDirector: placeholder,
  contactEmail: placeholder,
  dataRightsEmail: placeholder,
  cndpFiling: placeholder,
  // Source: vercel.com/legal/privacy-policy, read on 2026-12-14.
  hostingProvider: provided("Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, USA"),
};

export type LegalFactKey = keyof LegalConfig;

/** Display order of the publisher facts on the legal notice page. */
export const LEGAL_NOTICE_FACT_KEYS = [
  "publisherName",
  "legalForm",
  "registeredAddress",
  "commercialRegisterNumber",
  "ice",
  "publicationDirector",
  "contactEmail",
  "hostingProvider",
] as const satisfies readonly Exclude<LegalFactKey, "cndpFiling" | "dataRightsEmail">[];

export function listPlaceholderLegalFacts(config: LegalConfig = legalConfig): LegalFactKey[] {
  return (Object.keys(config) as LegalFactKey[]).filter(
    (key) => config[key].status === "placeholder",
  );
}

/**
 * "markers": show a visible "to be completed" marker for every placeholder.
 * "neutral": production — omit placeholder lines, never show a fake value.
 */
export type LegalDisplayMode = "markers" | "neutral";

export type LegalDisplayEnvironment = {
  readonly NODE_ENV?: string | undefined;
  readonly VERCEL_ENV?: string | undefined;
  readonly NEXT_PUBLIC_VERCEL_ENV?: string | undefined;
};

/**
 * Production is decided the way the app already does it (`routing/site.ts`):
 * on Vercel, `VERCEL_ENV === "production"`; preview and development
 * deployments show markers. Off Vercel, a production build (`next build`)
 * counts as production so a self-hosted build never shows markers.
 */
export function resolveLegalDisplayMode(environment: LegalDisplayEnvironment): LegalDisplayMode {
  const vercelEnvironment = environment.VERCEL_ENV?.trim() || environment.NEXT_PUBLIC_VERCEL_ENV?.trim();
  if (vercelEnvironment) return vercelEnvironment === "production" ? "neutral" : "markers";
  return environment.NODE_ENV === "production" ? "neutral" : "markers";
}

/**
 * Reads only values that are identical on the server and in client bundles
 * (`NODE_ENV` and the Vercel-exposed `NEXT_PUBLIC_VERCEL_ENV`, both inlined by
 * Next.js), so a client component such as the account suspension notice
 * hydrates without a mismatch. If Vercel does not expose
 * `NEXT_PUBLIC_VERCEL_ENV`, preview builds fall back to the production
 * ("neutral") rendering — the safe direction.
 */
export function getLegalDisplayMode(): LegalDisplayMode {
  return resolveLegalDisplayMode({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
  });
}

export type ResolvedLegalFact<Value> =
  | { readonly kind: "value"; readonly value: Value }
  | { readonly kind: "marker" }
  | { readonly kind: "omitted" };

export function resolveLegalFact<Value>(
  fact: LegalFact<Value>,
  mode: LegalDisplayMode,
): ResolvedLegalFact<Value> {
  if (fact.status === "provided") return { kind: "value", value: fact.value };
  return mode === "markers" ? { kind: "marker" } : { kind: "omitted" };
}

const EMAIL_PATTERN = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]{2,}$/;

export function isLegalEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** A `mailto:` href only for a provided, well-formed address; never a broken link. */
export function legalMailtoHref(fact: LegalFact): `mailto:${string}` | null {
  if (fact.status !== "provided" || !isLegalEmail(fact.value)) return null;
  return `mailto:${fact.value.trim()}`;
}

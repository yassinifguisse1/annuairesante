const JSON_LD_HTML_ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

const STREET_ADDRESS_MARKER =
  /(?:^|[\s,])(?:avenue|av\.?|boulevard|bd\.?|rue|route|road|street|lane|lot(?:issement)?|immeuble|résidence|residence|quartier|douar|hay|شارع|طريق|زنقة|حي|إقامة)(?=$|[\s,])/iu;
const LEADING_CIVIC_NUMBER = /^\s*\d{1,6}(?:\s*[a-z]|[-/]\d+)?(?=$|[\s,])/iu;

type PublicPostalLocation = {
  readonly addressLine1: string;
  readonly postalCode?: string | undefined;
  readonly city: { readonly name: string | null };
};

type JsonLdBreadcrumb = {
  readonly name: string;
  readonly path: `/${string}`;
};

/**
 * Keep labels and branch names out of Schema.org PostalAddress data. The
 * source field is public, but older/manual records can contain display text,
 * so structured data deliberately requires recognizable address syntax.
 */
export function publicStreetAddress(value: string): string | undefined {
  const candidate = value.trim();
  if (!candidate) return undefined;

  return STREET_ADDRESS_MARKER.test(candidate) ||
    LEADING_CIVIC_NUMBER.test(candidate)
    ? candidate
    : undefined;
}

export function buildPublicPostalAddress(location: PublicPostalLocation) {
  const streetAddress = publicStreetAddress(location.addressLine1);

  return {
    "@type": "PostalAddress",
    ...(streetAddress ? { streetAddress } : {}),
    ...(location.postalCode ? { postalCode: location.postalCode } : {}),
    ...(location.city.name
      ? { addressLocality: location.city.name }
      : {}),
    addressCountry: "MA",
  };
}

/**
 * Profile classification labels are omitted unless their own real public
 * landing page is modeled. Today Morocco has specialty pages, but no
 * profession or company-category landing routes.
 */
export function buildProfileBreadcrumbListItems(options: {
  readonly breadcrumbs: readonly JsonLdBreadcrumb[];
  readonly unsupportedClassificationName: string | undefined;
  readonly absoluteUrl: (path: `/${string}`) => string;
}) {
  const lastIndex = options.breadcrumbs.length - 1;
  const uniquePaths = new Set<string>();
  const supported = options.breadcrumbs.filter((item, index) => {
    const isIntermediateClassification =
      index > 0 &&
      index < lastIndex &&
      item.name === options.unsupportedClassificationName;

    if (isIntermediateClassification || uniquePaths.has(item.path)) {
      return false;
    }

    uniquePaths.add(item.path);
    return true;
  });

  return supported.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: options.absoluteUrl(item.path),
  }));
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (character) => JSON_LD_HTML_ESCAPES[character] ?? character,
  );
}

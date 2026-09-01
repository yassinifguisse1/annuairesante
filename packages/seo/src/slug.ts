const LIGATURES: Record<string, string> = {
  æ: "ae",
  œ: "oe",
  ß: "ss",
};

export function normalizeSlug(value: string): string {
  const withLigatures = value.replaceAll(/[æœß]/gi, (match) => {
    const replacement = LIGATURES[match.toLowerCase()];
    return match === match.toUpperCase()
      ? (replacement?.toUpperCase() ?? match)
      : (replacement ?? match);
  });

  return withLigatures
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .replaceAll(/\b(?:d|l|n|s|j|m|t|qu)['’`´]/gi, "")
    .replaceAll(/['’`´]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .split("-")
    .filter((part) => part.length > 0 && part !== "aux")
    .join("-");
}

export function isValidSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function assertValidSlug(value: string): string {
  if (!isValidSlug(value)) {
    throw new Error(`Invalid public slug: ${value}`);
  }

  return value;
}

/**
 * Published slugs stay stable. A later rename must pass `allowChange`
 * and be paired with a permanent redirect from the previous slug.
 */
export function resolveStableSlug(options: {
  publishedSlug?: string;
  nextName: string;
  allowChange?: boolean;
}): string {
  const nextSlug = assertValidSlug(normalizeSlug(options.nextName));

  if (options.publishedSlug && !options.allowChange) {
    return assertValidSlug(options.publishedSlug);
  }

  return nextSlug;
}

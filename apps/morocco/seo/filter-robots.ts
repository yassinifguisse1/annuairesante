import type { SeoDocument } from "@annuaire-sante/seo/contracts";

export function withFilterRobots(document: SeoDocument): SeoDocument {
  return {
    ...document,
    robots: {
      index: false,
      follow: true,
    },
  };
}

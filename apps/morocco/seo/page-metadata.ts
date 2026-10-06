import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import type { Metadata } from "next";

import { hasSeoFilters } from "@/routing/filters";
import { withFilterRobots } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

export async function metadataWithFilters(
  document: SeoDocument,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<Metadata> {
  const params = await searchParams;

  return toNextMetadata(
    hasSeoFilters(params) ? withFilterRobots(document) : document,
  );
}

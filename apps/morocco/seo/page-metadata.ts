import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import type { Metadata } from "next";

import { hasSeoFilters } from "../routing/filters.ts";
import { withFilterRobots } from "./filter-robots.ts";
import { toNextMetadata } from "./to-next-metadata.ts";

export async function metadataWithFilters(
  document: SeoDocument,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
  origin?: string,
): Promise<Metadata> {
  const params = await searchParams;

  return toNextMetadata(
    hasSeoFilters(params) ? withFilterRobots(document) : document,
    origin,
  );
}

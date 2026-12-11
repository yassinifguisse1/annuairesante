import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import {
  callerCanManageCompany,
  hasCompanyResponder,
  requireProfessionalSideAccess,
} from "./helpers";

const MAXIMUM_COMPANY_RESULTS = 10;
const MAXIMUM_SEARCH_LENGTH = 120;

const companyAffiliationCandidateValidator = v.object({
  id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  canRespond: v.boolean(),
});

async function findPublishedCompanyBySlug(
  ctx: QueryCtx,
  slug: string | null,
): Promise<Doc<"companies"> | null> {
  if (slug === null) return null;
  const company = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return company?.profileStatus === "published" ? company : null;
}

function mergeExactMatch(
  matches: Doc<"companies">[],
  exact: Doc<"companies"> | null,
): Doc<"companies">[] {
  if (exact === null) return matches.slice(0, MAXIMUM_COMPANY_RESULTS);
  return [
    exact,
    ...matches.filter((company) => company._id !== exact._id),
  ].slice(0, MAXIMUM_COMPANY_RESULTS);
}

export const searchPublishedCompaniesForAffiliation = query({
  args: {
    professionalId: v.id("professionals"),
    search: v.string(),
  },
  returns: v.array(companyAffiliationCandidateValidator),
  handler: async (ctx, args) => {
    const access = await requireProfessionalSideAccess(ctx, args.professionalId);
    const search = args.search.trim();
    if (search.length < 2 || search.length > MAXIMUM_SEARCH_LENGTH) {
      return [];
    }

    // Full-text search accepts up to 16 terms.
    const terms = search
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 16)
      .join(" ");
    const normalizedSlug = search.toLowerCase();
    const exactSlug = isValidSlug(normalizedSlug) ? normalizedSlug : null;
    if (!terms && exactSlug === null) {
      return [];
    }

    const [matches, exact] = await Promise.all([
      terms
        ? ctx.db
            .query("companies")
            .withSearchIndex("search_display_name", (index) =>
              index.search("displayName", terms).eq("profileStatus", "published"),
            )
            .take(MAXIMUM_COMPANY_RESULTS)
        : Promise.resolve([]),
      findPublishedCompanyBySlug(ctx, exactSlug),
    ]);

    const combined = mergeExactMatch(matches, exact);
    return await Promise.all(
      combined.map(async (company) => {
        const canRespond =
          (await hasCompanyResponder(ctx, company._id)) ||
          (await callerCanManageCompany(
            ctx,
            company._id,
            access.countryUser._id,
          ));
        return {
          id: company._id,
          slug: company.slug,
          displayName: company.displayName,
          canRespond,
        };
      }),
    );
  },
});

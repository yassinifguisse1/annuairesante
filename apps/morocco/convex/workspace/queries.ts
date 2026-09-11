import { v } from "convex/values";

import { query } from "../_generated/server";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import {
  companyMemberRoleValidator,
  companyProfileStatusValidator,
  companyRelationshipStatusValidator,
} from "../companies/validators";
import {
  MAXIMUM_PROFESSIONAL_MEMBERS,
} from "../professionals/helpers";
import {
  professionalMemberRoleValidator,
  professionalProfileStatusValidator,
  professionalRelationshipStatusValidator,
} from "../professionals/validators";
import { requireActiveCountryUser } from "../users/helpers";

const professionalActivityValidator = v.object({
  type: v.literal("professional"),
  membershipId: v.id("professionalMembers"),
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
  role: professionalMemberRoleValidator,
  status: professionalRelationshipStatusValidator,
});

const companyActivityValidator = v.object({
  type: v.literal("company"),
  membershipId: v.id("companyMembers"),
  companyId: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  role: companyMemberRoleValidator,
  status: companyRelationshipStatusValidator,
});

export const getMyProviderActivities = query({
  args: {},
  returns: v.array(
    v.union(professionalActivityValidator, companyActivityValidator),
  ),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const [professionalMemberships, companyMemberships] = await Promise.all([
      ctx.db
        .query("professionalMembers")
        .withIndex("by_user_and_status", (index) =>
          index.eq("countryUserId", countryUser._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_MEMBERS),
      ctx.db
        .query("companyMembers")
        .withIndex("by_user_and_status", (index) =>
          index.eq("countryUserId", countryUser._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_MEMBERS),
    ]);

    const professionals = (
      await Promise.all(
        professionalMemberships.map(async (membership) => {
          const professional = await ctx.db.get(
            "professionals",
            membership.professionalId,
          );
          if (professional === null) return null;
          return {
            type: "professional" as const,
            membershipId: membership._id,
            professionalId: professional._id,
            slug: professional.slug,
            displayName: professional.displayName,
            profileStatus: professional.profileStatus,
            role: membership.role,
            status: membership.status,
          };
        }),
      )
    ).filter((row) => row !== null);

    const companies = (
      await Promise.all(
        companyMemberships.map(async (membership) => {
          const company = await ctx.db.get("companies", membership.companyId);
          if (company === null) return null;
          return {
            type: "company" as const,
            membershipId: membership._id,
            companyId: company._id,
            slug: company.slug,
            displayName: company.displayName,
            profileStatus: company.profileStatus,
            role: membership.role,
            status: membership.status,
          };
        }),
      )
    ).filter((row) => row !== null);

    return [...professionals, ...companies].sort((left, right) =>
      left.displayName.localeCompare(right.displayName, "fr"),
    );
  },
});

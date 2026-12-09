import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { query } from "../_generated/server";
import { ADMIN_PORTAL_PERMISSION_KEYS } from "../authorization/catalog";
import { hasAnyPermission, hasPermission, hasRole } from "../authorization/helpers";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import {
  companyMemberRoleValidator,
  companyMemberStatusValidator,
  companyProfileStatusValidator,
} from "../companies/validators";
import { MAXIMUM_PROFESSIONAL_MEMBERS } from "../professionals/helpers";
import {
  professionalMemberRoleValidator,
  professionalProfileStatusValidator,
  professionalRelationshipStatusValidator,
} from "../professionals/validators";
import { requireActiveCountryUser } from "../users/helpers";
import {
  classifyPostLoginReturnTo,
  resolveDefaultAuthenticatedDestination,
} from "./postLoginDestination";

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
  status: companyMemberStatusValidator,
});

const accountContextValidator = v.object({
  hasAdminAccess: v.boolean(),
  hasProfessionalActivities: v.boolean(),
  hasCompanyActivities: v.boolean(),
  providerActivityCount: v.number(),
});

async function listActiveProviderMemberships(
  ctx: QueryCtx,
  countryUserId: Doc<"countryUsers">["_id"],
) {
  const [professionalMemberships, companyMemberships] = await Promise.all([
    ctx.db
      .query("professionalMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUserId).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_MEMBERS),
    ctx.db
      .query("companyMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUserId).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_MEMBERS),
  ]);

  return { professionalMemberships, companyMemberships };
}

export const getMyAccountContext = query({
  args: {},
  returns: accountContextValidator,
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const [memberships, hasAdminAccess] = await Promise.all([
      listActiveProviderMemberships(ctx, countryUser._id),
      hasAnyPermission(ctx, countryUser._id, ADMIN_PORTAL_PERMISSION_KEYS),
    ]);
    const professionalCount = memberships.professionalMemberships.length;
    const companyCount = memberships.companyMemberships.length;

    return {
      hasAdminAccess,
      hasProfessionalActivities: professionalCount > 0,
      hasCompanyActivities: companyCount > 0,
      providerActivityCount: professionalCount + companyCount,
    };
  },
});

export const getMyProviderActivities = query({
  args: {},
  returns: v.array(
    v.union(professionalActivityValidator, companyActivityValidator),
  ),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const { professionalMemberships, companyMemberships } =
      await listActiveProviderMemberships(ctx, countryUser._id);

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

function canManageAsProviderMember(role: string): boolean {
  return role === "owner" || role === "manager";
}

async function canAccessProfessionalWorkspace(
  ctx: QueryCtx,
  countryUserId: Doc<"countryUsers">["_id"],
  slug: string,
  memberships: Awaited<ReturnType<typeof listActiveProviderMemberships>>,
  section?: "leads",
): Promise<boolean> {
  const matches = await Promise.all(
    memberships.professionalMemberships.map(async (membership) => {
      if (!canManageAsProviderMember(membership.role)) return false;
      const professional = await ctx.db.get(
        "professionals",
        membership.professionalId,
      );
      return professional?.slug === slug;
    }),
  );
  if (matches.some(Boolean)) return true;

  if (section !== undefined || !(await hasPermission(ctx, countryUserId, "professionals.manage"))) {
    return false;
  }

  const professional = await ctx.db
    .query("professionals")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return professional !== null;
}

async function canAccessCompanyWorkspace(
  ctx: QueryCtx,
  countryUserId: Doc<"countryUsers">["_id"],
  slug: string,
  memberships: Awaited<ReturnType<typeof listActiveProviderMemberships>>,
  section?: "leads" | "members",
): Promise<boolean> {
  const matches = await Promise.all(
    memberships.companyMemberships.map(async (membership) => {
      if (!canManageAsProviderMember(membership.role) &&
          !(section === "leads" && membership.role === "sales")) return false;
      const company = await ctx.db.get("companies", membership.companyId);
      return company?.slug === slug;
    }),
  );
  if (matches.some(Boolean)) return true;

  if (section !== undefined || !(await hasPermission(ctx, countryUserId, "companies.manage"))) {
    return false;
  }

  const company = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return company !== null;
}

export const resolveAuthorizedPostLoginDestination = query({
  args: {
    locale: v.union(v.literal("fr"), v.literal("ar"), v.literal("en")),
    requestedReturnTo: v.union(v.string(), v.null()),
  },
  returns: v.object({
    destination: v.string(),
  }),
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const classified = classifyPostLoginReturnTo(args.requestedReturnTo);
    if (classified.kind === "public" || classified.kind === "workspace") {
      return { destination: classified.path };
    }

    const hasAdminAccess = await hasAnyPermission(ctx, countryUser._id, ADMIN_PORTAL_PERMISSION_KEYS);
    const fallback = resolveDefaultAuthenticatedDestination({
      locale: args.locale,
      hasAdminAccess,
    });

    if (classified.kind === "missing" || classified.kind === "unsafe") {
      return { destination: fallback };
    }

    if (classified.kind === "professional" || classified.kind === "company") {
      const memberships = await listActiveProviderMemberships(ctx, countryUser._id);
      const authorized = classified.kind === "professional"
        ? await canAccessProfessionalWorkspace(ctx, countryUser._id, classified.slug, memberships, classified.section)
        : await canAccessCompanyWorkspace(ctx, countryUser._id, classified.slug, memberships, classified.section);
      return { destination: authorized ? classified.path : fallback };
    }

    if (classified.section === "teamAccess") {
      const isOwner = await hasRole(ctx, countryUser._id, "platform_owner");
      return { destination: isOwner ? classified.path : fallback };
    }

    const sectionPermissions = {
      verification: "admin.verification.review",
      claims: "claims.manage",
      companies: "companies.publish",
      leads: "admin.leads.review",
      geography: "geography.manage",
      taxonomies: "taxonomy.manage",
      portal: null,
      professionals: null,
    } as const;
    const permission = sectionPermissions[classified.section];
    const authorized = permission === null
      ? hasAdminAccess
      : await hasPermission(ctx, countryUser._id, permission);

    return { destination: authorized ? classified.path : fallback };
  },
});

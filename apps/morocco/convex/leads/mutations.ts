import { getAuthUserId } from "@convex-dev/auth/server";
import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { findCompanyEquipmentBySlug } from "../companies/equipmentHelpers";
import { mutation } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import { digestEmailSecret } from "../users/email";
import {
  buildConvexAuthSubject,
  assertCountryUserActive,
  findCountryUserForAuthenticatedUser,
} from "../users/helpers";
import { detectLeadSpamSignals, hidesLeadFromProvider } from "../../lib/lead-spam";
import { sanitizeExplicitReturnTo } from "../workspace/postLoginDestination";
import { leadProductFields } from "./equipment";
import { leadError, requireProviderLead } from "./helpers";
import { listingAcceptsLeads } from "./recipients";
import {
  LEAD_CONFIRMATION_LIMIT_PER_ADDRESS,
  LEAD_CONFIRMATION_WINDOW_MS,
  LEAD_RATE_LIMIT_PER_ACCOUNT,
  LEAD_RATE_LIMIT_PER_SENDER,
  LEAD_RATE_LIMIT_PER_TARGET,
  LEAD_RATE_LIMIT_WINDOW_MS,
  LEAD_SENDER_RATE_LIMIT_WINDOW_MS,
  LEAD_TARGET_RATE_LIMIT_WINDOW_MS,
  assertContactChannel,
  normalizeContactName,
  normalizeMessage,
  normalizeOptionalEmail,
  normalizeOptionalPhone,
  normalizeSubmissionToken,
  senderNetwork,
} from "./submission";
import {
  DEFAULT_LEAD_STATUS,
  leadProviderValidator,
  leadSourceValidator,
  leadStatusValidator,
  leadTargetTypeValidator,
} from "./validators";

/** Resolve the authenticated CountryUser from trusted server context, if any. */
async function resolveOptionalRequester(
  ctx: MutationCtx,
): Promise<Id<"countryUsers"> | undefined> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) return undefined;
  const authUserId = await getAuthUserId(ctx);
  if (authUserId === null) return undefined;
  const countryUser = await findCountryUserForAuthenticatedUser(ctx, {
    authSubject: buildConvexAuthSubject(identity.issuer, authUserId),
    authUserId,
  });
  if (countryUser === null) return undefined;
  // A suspended account is refused, never downgraded to an anonymous visitor.
  assertCountryUserActive(countryUser);
  return countryUser._id;
}

/**
 * Fixed-window rate limiter. Safe under concurrency because Convex mutations are
 * serializable transactions: a conflicting increment triggers an OCC retry, so
 * no two submissions can both pass a full window undercounted.
 */
async function enforceRateLimit(
  ctx: MutationCtx,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<{ count: number; limit: number }> {
  const row = await ctx.db
    .query("leadRateLimits")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null) {
    await ctx.db.insert("leadRateLimits", { key, windowStart: now, count: 1 });
    return { count: 1, limit };
  }
  if (now - row.windowStart >= windowMs) {
    await ctx.db.patch("leadRateLimits", row._id, {
      windowStart: now,
      count: 1,
    });
    return { count: 1, limit };
  }
  if (row.count >= limit) {
    leadError(
      "LEAD_RATE_LIMITED",
      "Too many requests right now. Please try again later.",
    );
  }
  await ctx.db.patch("leadRateLimits", row._id, { count: row.count + 1 });
  return { count: row.count + 1, limit };
}

/**
 * Caps one network address per listing, signed in or not, so a single sender is
 * stopped before it can exhaust the shared per-target limit. The key stores a
 * digest, never the address, and `pruneRateLimits` deletes it once expired.
 * Without a known address only the per-target limit applies.
 */
async function enforceSenderRateLimit(
  ctx: MutationCtx,
  targetId: Id<"professionals"> | Id<"companies">,
  now: number,
) {
  const { ip } = await ctx.meta.getRequestMetadata();
  if (!ip) return [];
  return [await enforceRateLimit(
    ctx,
    `sender:${await digestEmailSecret(`${targetId}|${senderNetwork(ip)}`)}`,
    LEAD_RATE_LIMIT_PER_SENDER,
    LEAD_SENDER_RATE_LIMIT_WINDOW_MS,
    now,
  )];
}

/**
 * Non-throwing counter for the visitor confirmation email: a typed address can
 * belong to someone else, so each address receives a bounded number of
 * confirmations per window. The key stores a digest, never the address.
 */
async function consumeConfirmationAllowance(ctx: MutationCtx, normalizedEmail: string, now: number) {
  const key = `confirmation:${await digestEmailSecret(normalizedEmail)}`;
  const row = await ctx.db.query("leadRateLimits").withIndex("by_key", (q) => q.eq("key", key)).unique();
  if (row === null) {
    await ctx.db.insert("leadRateLimits", { key, windowStart: now, count: 1 });
    return true;
  }
  if (now - row.windowStart >= LEAD_CONFIRMATION_WINDOW_MS) {
    await ctx.db.patch("leadRateLimits", row._id, { windowStart: now, count: 1 });
    return true;
  }
  if (row.count >= LEAD_CONFIRMATION_LIMIT_PER_ADDRESS) return false;
  await ctx.db.patch("leadRateLimits", row._id, { count: row.count + 1 });
  return true;
}

function unmanaged(): never {
  leadError(
    "LEAD_TARGET_UNMANAGED",
    "This listing is not managed yet, so it cannot receive requests. Use its public contact details.",
  );
}

function normalizeContextSlug(slug: string | undefined): string | undefined {
  if (slug === undefined) return undefined;
  const trimmed = slug.trim();
  if (trimmed.length === 0) return undefined;
  if (!isValidSlug(trimmed)) {
    leadError("INVALID_LEAD_CONTEXT", "Invalid request context.");
  }
  return trimmed;
}

async function resolveServiceContext(
  ctx: MutationCtx,
  slug: string | undefined,
): Promise<Id<"services"> | undefined> {
  const normalized = normalizeContextSlug(slug);
  if (normalized === undefined) return undefined;
  const record = await ctx.db
    .query("services")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  if (record === null || record.status !== "active") {
    leadError("INVALID_LEAD_CONTEXT", "Invalid request context.");
  }
  return record._id;
}

async function resolveEquipmentTypeContext(
  ctx: MutationCtx,
  slug: string | undefined,
): Promise<Id<"equipmentTypes"> | undefined> {
  const normalized = normalizeContextSlug(slug);
  if (normalized === undefined) return undefined;
  const record = await ctx.db
    .query("equipmentTypes")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  if (record === null || record.status !== "active") {
    leadError("INVALID_LEAD_CONTEXT", "Invalid request context.");
  }
  return record._id;
}

async function resolveCityContext(
  ctx: MutationCtx,
  slug: string | undefined,
): Promise<Id<"cities"> | undefined> {
  const normalized = normalizeContextSlug(slug);
  if (normalized === undefined) return undefined;
  const record = await ctx.db
    .query("cities")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  if (record === null || record.status !== "active") {
    leadError("INVALID_LEAD_CONTEXT", "Invalid request context.");
  }
  return record._id;
}

/**
 * Public Lead submission (Step 10.2). Callable anonymously or authenticated.
 * Server-authoritative: the client cannot set status, timestamps, or the
 * requester identity, and the target is re-resolved by slug and must be
 * published. Returns only a minimal receipt.
 */
export const submitPublicLead = mutation({
  args: {
    targetType: leadTargetTypeValidator,
    slug: v.string(),
    contactName: v.string(),
    contactEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    message: v.string(),
    source: leadSourceValidator,
    sourcePath: v.optional(v.string()),
    serviceSlug: v.optional(v.string()),
    equipmentTypeSlug: v.optional(v.string()),
    /** Product page the request comes from; only for a Company. */
    productSlug: v.optional(v.string()),
    citySlug: v.optional(v.string()),
    submissionToken: v.string(),
    /** Non-semantic honeypot; see `LEAD_HONEYPOT_FIELD_NAME` / form `hp_chk`. */
    hpField: v.optional(v.string()),
    /** Page language; used only for the visitor's confirmation email. */
    locale: v.optional(appLocaleValidator),
  },
  returns: v.object({ status: v.literal("received") }),
  handler: async (ctx, args) => {
    const token = normalizeSubmissionToken(args.submissionToken);

    // Idempotency: a repeat of the same token is a no-op that returns success.
    const existing = await ctx.db
      .query("leadSubmissionTokens")
      .withIndex("by_token", (index) => index.eq("token", token))
      .unique();
    if (existing !== null) return { status: "received" as const };

    const contactName = normalizeContactName(args.contactName);
    const message = normalizeMessage(args.message);
    const email = normalizeOptionalEmail(args.contactEmail);
    const phone = normalizeOptionalPhone(args.contactPhone);
    assertContactChannel(email?.display, phone);

    if (!isValidSlug(args.slug.trim())) {
      leadError("LEAD_TARGET_UNAVAILABLE", "This listing is not available.");
    }
    const slug = args.slug.trim();

    const [serviceId, equipmentTypeId, cityId] = await Promise.all([
      resolveServiceContext(ctx, args.serviceSlug),
      resolveEquipmentTypeContext(ctx, args.equipmentTypeSlug),
      resolveCityContext(ctx, args.citySlug),
    ]);

    const sourcePath =
      args.sourcePath === undefined
        ? undefined
        : (sanitizeExplicitReturnTo(args.sourcePath) ?? undefined);

    const requesterCountryUserId = await resolveOptionalRequester(ctx);
    const now = Date.now();
    const rates: { count: number; limit: number }[] = [];

    if (requesterCountryUserId !== undefined) {
      rates.push(await enforceRateLimit(
        ctx,
        `account:${requesterCountryUserId}`,
        LEAD_RATE_LIMIT_PER_ACCOUNT,
        LEAD_RATE_LIMIT_WINDOW_MS,
        now,
      ));
    }

    const shared = {
      ...(requesterCountryUserId === undefined ? {} : { requesterCountryUserId }),
      contactName,
      ...(email === undefined
        ? {}
        : {
            contactEmail: email.display,
            contactEmailNormalized: email.normalized,
          }),
      ...(phone === undefined ? {} : { contactPhone: phone }),
      message,
      source: args.source,
      ...(sourcePath === undefined ? {} : { sourcePath }),
      ...(serviceId === undefined ? {} : { serviceId }),
      ...(equipmentTypeId === undefined ? {} : { equipmentTypeId }),
      ...(cityId === undefined ? {} : { cityId }),
      ...(args.locale === undefined ? {} : { contactLocale: args.locale }),
      status: DEFAULT_LEAD_STATUS,
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    };

    // Signals never drop a Lead: they mark it for administrator review.
    const spamFields = () => {
      const signals = detectLeadSpamSignals({ honeypot: args.hpField, contactName, message, rates });
      if (signals.length === 0) return {};
      return {
        spamState: "suspected" as const,
        spamSignals: signals,
        ...(hidesLeadFromProvider(signals) ? { spamHidden: true as const } : {}),
      };
    };

    let leadId: Id<"leads">;
    if (args.targetType === "professional") {
      const professional = await ctx.db
        .query("professionals")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      if (professional === null || professional.profileStatus !== "published") {
        leadError("LEAD_TARGET_UNAVAILABLE", "This listing is not available.");
      }
      // Only a listing someone can read accepts Leads (B2, S22).
      if (!(await listingAcceptsLeads(ctx, { kind: "professional", id: professional._id }))) unmanaged();
      rates.push(...(await enforceSenderRateLimit(ctx, professional._id, now)));
      rates.push(await enforceRateLimit(
        ctx,
        `target:professional:${professional._id}`,
        LEAD_RATE_LIMIT_PER_TARGET,
        LEAD_TARGET_RATE_LIMIT_WINDOW_MS,
        now,
      ));
      leadId = await ctx.db.insert("leads", {
        targetType: "professional",
        professionalId: professional._id,
        ...shared,
        ...spamFields(),
      });
    } else {
      const company = await ctx.db
        .query("companies")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      if (company === null || company.profileStatus !== "published") {
        leadError("LEAD_TARGET_UNAVAILABLE", "This listing is not available.");
      }
      if (!(await listingAcceptsLeads(ctx, { kind: "company", id: company._id }))) unmanaged();
      rates.push(...(await enforceSenderRateLimit(ctx, company._id, now)));
      rates.push(await enforceRateLimit(
        ctx,
        `target:company:${company._id}`,
        LEAD_RATE_LIMIT_PER_TARGET,
        LEAD_TARGET_RATE_LIMIT_WINDOW_MS,
        now,
      ));
      // A product removed while the visitor was writing does not lose the request.
      const product = args.productSlug === undefined
        ? null
        : await findCompanyEquipmentBySlug(ctx, company._id, args.productSlug);
      leadId = await ctx.db.insert("leads", {
        targetType: "company",
        companyId: company._id,
        ...shared,
        ...(product === null ? {} : leadProductFields(product.row)),
        ...spamFields(),
      });
    }

    const inserted = await ctx.db.get("leads", leadId);
    if (inserted?.spamState === "suspected") {
      await ctx.db.insert("leadSpamEvents", {
        leadId,
        action: "flagged_suspected",
        signals: inserted.spamSignals ?? [],
        createdAt: now,
      });
    }

    await ctx.db.insert("leadSubmissionTokens", {
      token,
      leadId,
      createdAt: now,
    });

    // Spam-hidden Leads (honeypot hits) notify nobody, visitor included.
    if (inserted?.spamHidden !== true) {
      const confirmVisitor = email !== undefined && await consumeConfirmationAllowance(ctx, email.normalized, now);
      await ctx.scheduler.runAfter(0, internal.notifications.delivery.notifyNewLead, { leadId, confirmVisitor });
    }

    return { status: "received" as const };
  },
});

/** Update one Provider's Lead and append its audit history in the same transaction. */
export const updateLeadStatus = mutation({
  args: {
    provider: leadProviderValidator,
    leadId: v.id("leads"),
    status: leadStatusValidator,
    expectedStatus: leadStatusValidator,
  },
  returns: v.object({ status: leadStatusValidator, updatedAt: v.number() }),
  handler: async (ctx, { provider, leadId, status, expectedStatus }) => {
    const { countryUser, lead } = await requireProviderLead(ctx, provider, leadId);
    if (lead.status === status) {
      return { status, updatedAt: lead.updatedAt };
    }
    if (lead.status !== expectedStatus) {
      leadError(
        "LEAD_STATUS_CHANGED",
        "The lead status changed. Review its current status and try again.",
      );
    }

    const updatedAt = Date.now();
    await ctx.db.patch("leads", leadId, { status, updatedAt, lastActivityAt: updatedAt });
    await ctx.db.insert("leadStatusEvents", {
      leadId,
      previousStatus: lead.status,
      status,
      actorDisplayName: countryUser.displayName,
      actorCountryUserId: countryUser._id,
      createdAt: updatedAt,
    });
    return { status, updatedAt };
  },
});

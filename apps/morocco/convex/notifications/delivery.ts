import { v } from "convex/values";

import { countryConfig } from "../../config/country";
import { isSupportedLocale, type AppLocale } from "../../i18n/locales";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalAction, internalQuery, type ActionCtx, type MutationCtx } from "../_generated/server";
import { invitationOrigin } from "../companies/invitations";
import { leadEquipmentName } from "../leads/equipment";
import { listListingManagers, listNewLeadRecipients } from "../leads/recipients";
import type { LeadProviderRef } from "../leads/validators";
import { canSendEmail, sendTransactionalEmail } from "../users/email";
import { renderNotification } from "./copy";
import {
  notificationListingValidator,
  notificationMessageValidator,
  type NotificationListing,
  type NotificationMessage,
} from "./validators";

/**
 * Transactional notifications. Mutations only schedule work with ids and
 * non-personal content; the actions below read addresses at send time, skip
 * suspended accounts, and send through `sendTransactionalEmail` (Resend, or the
 * development outbox in browser tests) with a stable idempotency key, so a
 * retried action never sends twice.
 */

export function recipientLocale(user: Pick<Doc<"countryUsers">, "preferredLocale"> | null): AppLocale {
  const preferred = user?.preferredLocale;
  return preferred !== undefined && isSupportedLocale(preferred) ? preferred : countryConfig.defaultLocale;
}

const recipientValidator = v.union(v.null(), v.object({ email: v.string(), locale: v.string() }));

export const loadAccountRecipient = internalQuery({
  args: { countryUserId: v.id("countryUsers") },
  returns: recipientValidator,
  handler: async (ctx, { countryUserId }) => {
    const user = await ctx.db.get("countryUsers", countryUserId);
    if (user === null || user.status !== "active") return null;
    return { email: user.email, locale: recipientLocale(user) };
  },
});

function deliveryReady() {
  const origin = invitationOrigin();
  if (origin === null || !canSendEmail()) {
    // Expected on deployments without email; nothing personal is logged.
    console.warn("Notification skipped: email delivery or SITE_URL is not configured.");
    return null;
  }
  return origin;
}

async function deliver(
  ctx: Pick<ActionCtx, "runMutation">,
  recipient: { email: string; locale: string },
  message: NotificationMessage,
  idempotencyKey: string,
  origin: string,
) {
  const locale = isSupportedLocale(recipient.locale) ? recipient.locale : countryConfig.defaultLocale;
  const { subject, text } = renderNotification(message, locale, origin);
  await sendTransactionalEmail({ to: recipient.email, subject, text }, idempotencyKey, ctx);
}

/** Sends one message to one account, unless the account is suspended or gone. */
export const sendToAccount = internalAction({
  args: { countryUserId: v.id("countryUsers"), message: notificationMessageValidator, idempotencyKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { countryUserId, message, idempotencyKey }) => {
    const origin = deliveryReady();
    if (origin === null) return null;
    const recipient = await ctx.runQuery(internal.notifications.delivery.loadAccountRecipient, { countryUserId });
    if (recipient === null) return null;
    await deliver(ctx, recipient, message, idempotencyKey, origin);
    return null;
  },
});

export function scheduleAccountNotification(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
  message: NotificationMessage,
  idempotencyKey: string,
) {
  return ctx.scheduler.runAfter(0, internal.notifications.delivery.sendToAccount, {
    countryUserId, message, idempotencyKey,
  });
}

/** Builds the public listing reference used by notification copy. */
export async function notificationListing(
  ctx: MutationCtx,
  provider: LeadProviderRef,
): Promise<NotificationListing | null> {
  const listing = provider.kind === "professional"
    ? await ctx.db.get("professionals", provider.id)
    : await ctx.db.get("companies", provider.id);
  return listing === null ? null : { kind: provider.kind, name: listing.displayName, slug: listing.slug };
}

/** Schedules a message about a listing to one account (for example a Claimant). */
export async function scheduleListingNotification(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
  provider: LeadProviderRef,
  build: (listing: NotificationListing) => NotificationMessage,
  idempotencyKey: string,
) {
  const listing = await notificationListing(ctx, provider);
  if (listing === null) return;
  await scheduleAccountNotification(ctx, countryUserId, build(listing), idempotencyKey);
}

/** Schedules a message to every active owner of a listing (suspended and removed owners are skipped). */
export async function scheduleListingOwnersNotification(
  ctx: MutationCtx,
  provider: LeadProviderRef,
  build: (listing: NotificationListing) => NotificationMessage,
  idempotencyKey: string,
) {
  const listing = await notificationListing(ctx, provider);
  if (listing === null) return;
  const owners = await listListingManagers(ctx, provider, { ownersOnly: true });
  const message = build(listing);
  for (const owner of owners) {
    await scheduleAccountNotification(ctx, owner.countryUserId, message, `${idempotencyKey}/${owner.countryUserId}`);
  }
}

// ---------------------------------------------------------------------------
// New Lead
// ---------------------------------------------------------------------------

export const planNewLeadNotification = internalQuery({
  args: { leadId: v.id("leads") },
  returns: v.union(v.null(), v.object({
    listing: notificationListingValidator,
    recipients: v.array(v.object({
      countryUserId: v.id("countryUsers"),
      email: v.string(),
      locale: v.string(),
      equipmentName: v.union(v.string(), v.null()),
    })),
    confirmation: v.union(v.null(), v.object({ email: v.string(), locale: v.string() })),
  })),
  handler: async (ctx, { leadId }) => {
    const lead = await ctx.db.get("leads", leadId);
    // Spam-hidden Leads (honeypot hits) never notify anyone.
    if (lead === null || lead.spamHidden === true) return null;
    const listingDoc = lead.targetType === "professional"
      ? await ctx.db.get("professionals", lead.professionalId)
      : await ctx.db.get("companies", lead.companyId);
    if (listingDoc === null) return null;
    const workers = await listNewLeadRecipients(ctx, lead);
    return {
      listing: { kind: lead.targetType, name: listingDoc.displayName, slug: listingDoc.slug },
      recipients: await Promise.all(workers.map(async ({ countryUserId, user }) => {
        const locale = recipientLocale(user);
        return { countryUserId, email: user.email, locale, equipmentName: await leadEquipmentName(ctx, lead, locale) };
      })),
      confirmation: lead.contactEmail === undefined
        ? null
        : { email: lead.contactEmail, locale: lead.contactLocale ?? countryConfig.defaultLocale },
    };
  },
});

/**
 * Emails the listing's active owners and managers (and a Company Lead's
 * assignee) that a request arrived, with only the listing name, the requested
 * equipment's name and an inbox link, then sends the visitor's confirmation when requested.
 */
export const notifyNewLead = internalAction({
  args: { leadId: v.id("leads"), confirmVisitor: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { leadId, confirmVisitor }) => {
    const origin = deliveryReady();
    if (origin === null) return null;
    const plan = await ctx.runQuery(internal.notifications.delivery.planNewLeadNotification, { leadId });
    if (plan === null) return null;
    const failures: unknown[] = [];
    for (const recipient of plan.recipients) {
      try {
        await deliver(ctx, recipient, {
          type: "new_lead",
          listing: plan.listing,
          ...(recipient.equipmentName === null ? {} : { equipmentName: recipient.equipmentName }),
        }, `lead-new/${leadId}/${recipient.countryUserId}`, origin);
      } catch (error) {
        failures.push(error);
      }
    }
    if (confirmVisitor && plan.confirmation !== null) {
      try {
        await deliver(ctx, plan.confirmation, { type: "lead_confirmation", listing: plan.listing }, `lead-confirmation/${leadId}`, origin);
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) throw failures[0];
    return null;
  },
});

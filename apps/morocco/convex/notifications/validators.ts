import { v, type Infer } from "convex/values";

/**
 * Transactional notification messages. They carry only what the email needs:
 * a listing's public name and slug, the public name of the equipment a Lead is
 * about (the Company's own product or its Equipment Type), a decision, an
 * administrator's reason, and Lead ids for links. Never a Lead's contact name,
 * contact details or message.
 */

export const notificationListingValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  name: v.string(),
  slug: v.string(),
});
export type NotificationListing = Infer<typeof notificationListingValidator>;

const reason = v.optional(v.string());

export const notificationMessageValidator = v.union(
  v.object({
    type: v.literal("new_lead"),
    listing: notificationListingValidator,
    /** In the recipient's language; absent when the Lead names no equipment. */
    equipmentName: v.optional(v.string()),
  }),
  v.object({
    type: v.literal("claim_decision"),
    decision: v.union(v.literal("approved"), v.literal("rejected"), v.literal("information_requested")),
    listing: notificationListingValidator,
    reason,
  }),
  v.object({
    type: v.literal("verification_decision"),
    decision: v.union(
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("information_requested"),
      v.literal("revoked"),
    ),
    listing: notificationListingValidator,
    reason,
  }),
  v.object({
    type: v.literal("listing_status"),
    action: v.union(
      v.literal("changes_requested"),
      v.literal("suspended"),
      v.literal("archived"),
      v.literal("unpublished"),
    ),
    listing: notificationListingValidator,
    reason,
  }),
  v.object({
    type: v.literal("follow_up_digest"),
    dueCount: v.number(),
    overdueCount: v.number(),
    leads: v.array(v.object({
      kind: v.union(v.literal("professional"), v.literal("company")),
      slug: v.string(),
      leadId: v.id("leads"),
    })),
  }),
  v.object({ type: v.literal("lead_confirmation"), listing: notificationListingValidator }),
  /** One follow-up reached its due time. Carries no follow-up title or Lead contact data. */
  v.object({ type: v.literal("follow_up_due"), listing: notificationListingValidator, leadId: v.id("leads") }),
);
export type NotificationMessage = Infer<typeof notificationMessageValidator>;

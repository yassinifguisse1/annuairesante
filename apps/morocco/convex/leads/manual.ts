import { v } from "convex/values";

import { mutation } from "../_generated/server";
import {
  leadError,
  requireCompanyLeadAccess,
  requireProfessionalLeadAccess,
} from "./helpers";
import {
  assertContactChannel,
  normalizeContactName,
  normalizeMessage,
  normalizeOptionalEmail,
  normalizeOptionalPhone,
} from "./submission";
import {
  DEFAULT_LEAD_STATUS,
  leadProviderValidator,
  leadStatusValidator,
  manualLeadSourceValidator,
} from "./validators";

/**
 * Create a manual Lead (phone call or walk-in request) directly inside a
 * Provider's private CRM. Only active Professional owners/managers and active
 * Company owners/managers may add manual Leads; archived listings are refused.
 */
export const createManualLead = mutation({
  args: {
    provider: leadProviderValidator,
    contactName: v.string(),
    contactEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    message: v.string(),
    source: manualLeadSourceValidator,
    status: v.optional(leadStatusValidator),
  },
  returns: v.object({ leadId: v.id("leads") }),
  handler: async (ctx, args) => {
    const access =
      args.provider.kind === "professional"
        ? await requireProfessionalLeadAccess(ctx, args.provider.id)
        : await requireCompanyLeadAccess(ctx, args.provider.id, true);

    const profileStatus =
      "professional" in access
        ? access.professional.profileStatus
        : access.company.profileStatus;
    if (profileStatus === "archived") {
      leadError(
        "LEAD_LISTING_ARCHIVED",
        "Cannot add leads to an archived listing.",
      );
    }

    const contactName = normalizeContactName(args.contactName);
    const message = normalizeMessage(args.message);
    const email = normalizeOptionalEmail(args.contactEmail);
    const phone = normalizeOptionalPhone(args.contactPhone);
    assertContactChannel(email?.display, phone);

    const now = Date.now();
    const shared = {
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
      status: args.status ?? DEFAULT_LEAD_STATUS,
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const leadId =
      "professional" in access
        ? await ctx.db.insert("leads", {
            targetType: "professional",
            professionalId: access.professional._id,
            ...shared,
          })
        : await ctx.db.insert("leads", {
            targetType: "company",
            companyId: access.company._id,
            ...shared,
          });

    return { leadId };
  },
});

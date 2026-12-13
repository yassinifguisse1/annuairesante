import { v } from "convex/values";

import { mutation, query } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import {
  leadProductFields,
  listRequestableProducts,
  productUnavailable,
  requireRequestableProduct,
} from "./equipment";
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
 * Products a manual Company Lead can be about. Readable by exactly the members
 * who may add one (`leads.manage`); listing permissions are not needed.
 */
export const listManualLeadProducts = query({
  args: { companyId: v.id("companies"), locale: appLocaleValidator },
  returns: v.array(v.object({
    id: v.id("companyEquipment"),
    /** Null when the item has no name of its own and its type has none in this language. */
    name: v.union(v.string(), v.null()),
    brand: v.union(v.string(), v.null()),
  })),
  handler: async (ctx, { companyId, locale }) => {
    await requireCompanyLeadAccess(ctx, companyId, true);
    return await listRequestableProducts(ctx, companyId, locale);
  },
});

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
    /** The Company's own active product the request is about. */
    companyEquipmentId: v.optional(v.id("companyEquipment")),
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

    if (args.companyEquipmentId !== undefined && !("company" in access)) productUnavailable();
    const product = args.companyEquipmentId === undefined || !("company" in access)
      ? null
      : await requireRequestableProduct(ctx, access.company._id, args.companyEquipmentId);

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
            ...(product === null ? {} : leadProductFields(product)),
          });

    return { leadId };
  },
});

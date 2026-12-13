import { v } from "convex/values";

import { productSearchText } from "../../domain/product-search.ts";
import { internal } from "../_generated/api";
import { internalMutation } from "../_generated/server";

const REFRESH_PAGE_SIZE = 100;

/**
 * Rebuilds `companyEquipment.searchText`, one page per transaction, rescheduling itself until done.
 * Only rows whose text is missing or outdated are written, so it can run again at any time.
 * Run once after deploying, because older products cannot be found by name until then:
 *
 *   pnpm --filter @annuaire-sante/morocco exec convex run companies/equipmentSearch:refreshEquipmentSearchText
 *
 * With `equipmentTypeId` it covers that type only: this runs when an Equipment Type is renamed.
 */
export const refreshEquipmentSearchText = internalMutation({
  args: {
    equipmentTypeId: v.optional(v.id("equipmentTypes")),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, { equipmentTypeId, cursor }) => {
    const table = ctx.db.query("companyEquipment");
    const result = await (equipmentTypeId === undefined
      ? table
      : table.withIndex("by_equipment_type", (index) => index.eq("equipmentTypeId", equipmentTypeId))
    ).paginate({ numItems: REFRESH_PAGE_SIZE, cursor: cursor ?? null });
    for (const row of result.page) {
      const type =
        row.equipmentTypeId === undefined
          ? null
          : await ctx.db.get("equipmentTypes", row.equipmentTypeId);
      const searchText = productSearchText(row, type);
      // `updatedAt` stays: it guards the Company's own edits, and nothing it wrote has changed.
      if (row.searchText !== searchText) {
        await ctx.db.patch("companyEquipment", row._id, { searchText });
      }
    }
    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.companies.equipmentSearch.refreshEquipmentSearchText, {
        ...(equipmentTypeId === undefined ? {} : { equipmentTypeId }),
        cursor: result.continueCursor,
      });
    }
    return null;
  },
});

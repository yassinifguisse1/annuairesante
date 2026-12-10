import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { MAXIMUM_PROFESSIONAL_PROFESSIONS } from "../professionals/helpers";
import {
  registrationKeysForProfessions,
  type ProfessionalRegistrationKey,
} from "./registrationValidators";

/**
 * The registration numbers a Professional can declare, from the active
 * professions assigned to it. No profession means no numbers.
 */
export async function applicableProfessionalRegistrationKeys(
  ctx: QueryCtx | MutationCtx,
  professionalId: Id<"professionals">,
): Promise<ProfessionalRegistrationKey[]> {
  const rows = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional_and_status", (q) =>
      q.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_PROFESSIONS);
  const professions = await Promise.all(
    rows.map((row) => ctx.db.get("professions", row.professionId)),
  );
  return registrationKeysForProfessions(
    professions.filter(
      (profession) => profession !== null && profession.status === "active",
    ) as NonNullable<(typeof professions)[number]>[],
  );
}

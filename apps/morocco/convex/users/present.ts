import { listAssignedRoleKeys } from "../authorization/helpers";
import { resolveWorkspaceKind } from "../authorization/workspace";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { toCurrentCountryUser } from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;

export async function presentCurrentCountryUser(
  ctx: DatabaseCtx,
  countryUser: Doc<"countryUsers">,
) {
  const roleKeys = await listAssignedRoleKeys(ctx, countryUser._id);

  return {
    ...toCurrentCountryUser(countryUser),
    workspaceKind: resolveWorkspaceKind(roleKeys),
  };
}

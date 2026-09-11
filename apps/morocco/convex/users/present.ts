import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { toCurrentCountryUser } from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;

export async function presentCurrentCountryUser(
  _ctx: DatabaseCtx,
  countryUser: Doc<"countryUsers">,
) {
  return toCurrentCountryUser(countryUser);
}

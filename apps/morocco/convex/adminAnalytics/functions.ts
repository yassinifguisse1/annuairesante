import { customCtx, customMutation } from "convex-helpers/server/customFunctions";
import { Triggers } from "convex-helpers/server/triggers";
import type { GenericDataModel } from "convex/server";

import type { DataModel } from "../_generated/dataModel";
import {
  internalMutation as rawInternalMutation,
  mutation as rawMutation,
  type MutationCtx,
} from "../_generated/server";
import {
  companiesCurrent,
  companyClaimsCurrent,
  companyCreation,
  companyVerificationCurrent,
  leadCreation,
  leadsCurrent,
  professionalClaimsCurrent,
  professionalCreation,
  professionalsCurrent,
  professionalVerificationCurrent,
} from "./aggregates";

type TriggerDataModel = DataModel & GenericDataModel;

const analyticsTriggers = new Triggers<TriggerDataModel, MutationCtx>();

analyticsTriggers.register("professionals", professionalsCurrent.idempotentTrigger());
analyticsTriggers.register("professionals", professionalCreation.idempotentTrigger());
analyticsTriggers.register("companies", companiesCurrent.idempotentTrigger());
analyticsTriggers.register("companies", companyCreation.idempotentTrigger());
analyticsTriggers.register("leads", leadsCurrent.idempotentTrigger());
analyticsTriggers.register("leads", leadCreation.idempotentTrigger());
analyticsTriggers.register(
  "professionalClaims",
  professionalClaimsCurrent.idempotentTrigger(),
);
analyticsTriggers.register("companyClaims", companyClaimsCurrent.idempotentTrigger());
analyticsTriggers.register(
  "professionalVerificationRequests",
  professionalVerificationCurrent.idempotentTrigger(),
);
analyticsTriggers.register(
  "companyVerificationRequests",
  companyVerificationCurrent.idempotentTrigger(),
);

const withAnalyticsTriggers = customCtx<MutationCtx, MutationCtx>((ctx) =>
  analyticsTriggers.wrapDB(ctx),
);

export const mutation = customMutation(rawMutation, withAnalyticsTriggers);
export const internalMutation = customMutation(
  rawInternalMutation,
  withAnalyticsTriggers,
);

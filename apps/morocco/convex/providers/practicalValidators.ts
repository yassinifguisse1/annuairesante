import { v, type Infer } from "convex/values";

/**
 * The indicative consultation fee a Professional may show. Pure helpers only,
 * so they can run in queries, mutations and tests. Opening Hours live in
 * `convex/openingHours` and the Profile Image in `convex/listingMedia`.
 */

/** Whole amounts in the Country Configuration currency. */
export const consultationFeeValidator = v.object({
  minimum: v.number(),
  maximum: v.optional(v.number()),
});

export type ConsultationFee = Infer<typeof consultationFeeValidator>;

export const MAXIMUM_CONSULTATION_FEE = 100_000;

type Fail = (code: string, message: string) => never;

export function sanitizeConsultationFee(
  value: ConsultationFee,
  fail: Fail,
): ConsultationFee {
  const isAmount = (amount: number) =>
    Number.isInteger(amount) && amount > 0 && amount <= MAXIMUM_CONSULTATION_FEE;
  if (!isAmount(value.minimum)) {
    fail(
      "INVALID_CONSULTATION_FEE",
      `Fees must be whole amounts between 1 and ${MAXIMUM_CONSULTATION_FEE}.`,
    );
  }
  if (value.maximum === undefined || value.maximum === value.minimum) {
    return { minimum: value.minimum };
  }
  if (!isAmount(value.maximum) || value.maximum < value.minimum) {
    fail(
      "INVALID_CONSULTATION_FEE",
      "The maximum fee must be a whole amount above the minimum fee.",
    );
  }
  return { minimum: value.minimum, maximum: value.maximum };
}

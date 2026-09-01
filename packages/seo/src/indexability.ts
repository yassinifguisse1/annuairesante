import type { IndexabilityStatus } from "./contracts";

export type IndexabilitySignals = {
  readonly explicitStatus?: IndexabilityStatus;
  readonly resultCount?: number;
  readonly hasUniqueMetadata?: boolean;
  readonly hasLocalRelevance?: boolean;
  readonly hasUsefulContent?: boolean;
};

export const DEFAULT_MIN_RESULTS_FOR_INDEX = 3;

export function evaluateIndexability(
  signals: IndexabilitySignals = {},
): IndexabilityStatus {
  if (signals.explicitStatus) {
    return signals.explicitStatus;
  }

  const hasEnoughResults =
    (signals.resultCount ?? 0) >= DEFAULT_MIN_RESULTS_FOR_INDEX;

  if (
    hasEnoughResults &&
    signals.hasUniqueMetadata === true &&
    signals.hasLocalRelevance === true &&
    signals.hasUsefulContent === true
  ) {
    return "indexable";
  }

  return "noindex";
}

export function isPubliclyResolvable(
  status: IndexabilityStatus,
): boolean {
  return status === "indexable" || status === "noindex";
}

export function isSitemapEligible(status: IndexabilityStatus): boolean {
  return status === "indexable";
}

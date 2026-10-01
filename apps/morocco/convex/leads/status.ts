import { v, type Infer } from "convex/values";

/** Stable, language-neutral CRM lifecycle shared by Lead and assignment read models. */
export const leadStatusValidator = v.union(
  v.literal("new"),
  v.literal("contacted"),
  v.literal("qualified"),
  v.literal("in_progress"),
  v.literal("won"),
  v.literal("lost"),
);
export type LeadStatus = Infer<typeof leadStatusValidator>;

export const LEAD_STATUSES: readonly LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "in_progress",
  "won",
  "lost",
] as const;

export const DEFAULT_LEAD_STATUS: LeadStatus = "new";

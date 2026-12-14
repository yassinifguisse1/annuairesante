/**
 * Public Lead form honeypot field name (Step 10.2).
 *
 * Must stay non-semantic: names like `website`, `url`, `email`, or `phone`
 * are filled by Chrome/Safari/Firefox autofill and password managers, which
 * produced false-positive `LEAD_SUBMISSION_REJECTED` rejections.
 *
 * Keep in sync with `convex/leads/submission.ts` (`LEAD_HONEYPOT_FIELD_NAME`)
 * and the `hpField` mutation argument on `submitPublicLead`.
 */
export const LEAD_HONEYPOT_FIELD_NAME = "hp_chk" as const;

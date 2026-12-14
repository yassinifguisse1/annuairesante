import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "sweep unattached verification uploads",
  { minutes: 30 },
  internal.verification.cleanup.sweepUnattachedVerificationUploads,
  {},
);

// 07:00 UTC is 08:00 in Casablanca (07:00 during Ramadan): the follow-up
// digest arrives at the start of the working day.
crons.cron(
  "email daily lead follow-up digest",
  "0 7 * * *",
  internal.leads.reminders.startFollowUpDigest,
  {},
);

// Lead retention (countryConfig.leadRetentionMonths), outside working hours.
crons.cron(
  "delete leads past retention",
  "30 2 * * *",
  internal.leads.retention.sweepExpiredLeads,
  {},
);

crons.interval(
  "delete expired lead rate limits",
  { hours: 1 },
  internal.leads.retention.pruneRateLimits,
  {},
);

export default crons;

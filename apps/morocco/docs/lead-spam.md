# Lead spam

Providers decide what is spam. Administrators see counts only, never Lead contents.

## Signals at submission

Public Lead submissions are never dropped for looking like spam. `submitPublicLead`
runs `lib/lead-spam.ts` and marks the Lead `suspected` for the Provider to confirm:

| Signal | Rule | Effect |
| --- | --- | --- |
| `honeypot` | Hidden `hp_chk` field filled | Suspected, and filed under the Provider's Spam filter |
| `links` | Any link in the name, or more than one link in the message | Suspected, stays in the inbox with a badge |
| `high_volume` | More than half of an account or target rate-limit window used | Suspected, stays in the inbox with a badge |

The hard rate limits still reject with `LEAD_RATE_LIMITED`:

- 5 per account per 10 minutes
- 5 per sender network and target per hour, signed in or not
- 30 per target per hour, as a backstop

The sender network is the client IP from `ctx.meta.getRequestMetadata()` (IPv6
reduced to its /64). Only a digest of the target and network is stored, and
`leads/retention:pruneRateLimits` deletes expired counters hourly. If Convex
reports no IP, only the other limits apply. A sender using many networks can
still reach the target limit.

## Provider CRM

On a Lead's page, Provider members who can work the Lead (the same membership,
role and assignment checks as status changes) mark it as spam or not spam with
an optional reason (`leads/spam:setLeadSpamState`). Each decision is stored in
`leadSpamEvents` and shown as a history (`leads/spam:getLeadSpamHistory`).

A Lead marked as spam gets `spamHidden: true`. Every Provider list, status count,
overview and search reads through indexes or a search filter that start with
`spamHidden`, so spam drops out of the defaults without scanning. The inbox's
Spam filter (`status=spam`) and its count read the same indexes with
`spamHidden: true`. "Not spam" clears the flag.

Spam-hidden Leads send no Provider Notification: a honeypot Lead emails nobody,
and the visitor gets no confirmation. Marking a Lead as spam cancels its open
follow-ups, and the daily follow-up digest skips spam-hidden Leads.

## Admin reporting

`/espace/admin/leads` excludes spam from its list and statistics. Its Spam panel
shows counts only: valid, marked as spam, flagged by checks, and valid vs. spam per
month (`getAdminLeadOversightStats.spam`). It reads `by_spam_state_and_created`
over the selected period and caps at 1,000 per state.

Existing Leads need no backfill: they have no `spamHidden` and stay visible.

# Account data deletion runbook (Morocco)

Use this runbook when a person asks, under Law 09-08, for their Annuaire Santé
Maroc account and its data to be deleted. It covers the account, the draft
listings it alone manages and its Lead data.

Requests about a **public listing** (correct, remove, object) do not need this
runbook: they arrive through the public "Demander une correction ou une
suppression" form on each listing and are handled in
`/espace/admin/demandes`.

The address where people send these requests is the `dataRightsEmail` value in
`config/legal.ts`. It is shown on the privacy notice (`/confidentialite`) and in
the account suspension notice.

## Admin gate

The deletion functions live in `convex/accounts/dataDeletion.ts` and are
**internal** Convex functions (`internalQuery` / `internalMutation`). They are
not part of the public API: no browser, signed-in user or administrator UI can
call them. They can only be run:

- with `pnpm exec convex run`, which needs the deployment's deploy key
  (`CONVEX_DEPLOY_KEY`) or a logged-in Convex team member, or
- from the Convex dashboard (Functions → `accounts/dataDeletion`).

Access to the Morocco Convex project is therefore the admin gate. Only people
with that access can run this runbook. Run every command from `apps/morocco`
against the Morocco deployment only.

## Before you start

1. **Confirm the requester owns the account.** Reply only to the account's
   e-mail address, and ask the person to confirm from it. Do not act on a
   request sent from a different address.
2. **Find the account id.** In `/espace/admin/utilisateurs`, search by e-mail
   and open the account. The account reference is the `countryUsers` id. You
   can also find it in the dashboard: Data → `countryUsers`, index `by_email`.
3. **Suspend the account** from its admin page, with a reason such as
   "Suppression demandée (loi 09-08)". The deletion function refuses an active
   account (`ACCOUNT_STILL_ACTIVE`) so nothing new is written while it works in
   batches.
4. **Remove administrative access** if the account has any (roles,
   permissions, or an active Editorial Studio membership) through
   `/espace/admin/equipe`. The function refuses an account with administrative
   access (`ACCOUNT_HAS_ADMIN_ACCESS`). Platform owners must hand over ownership
   first.
5. **Preview** what will happen:

   ```sh
   pnpm exec convex run --prod accounts/dataDeletion:previewAccountDeletion \
     '{"countryUserId":"<countryUsers id>"}'
   ```

   The result lists `blockers` (must be empty), every listing the account is a
   member of with the planned `action`, the number of Leads it sent and its
   claims. `truncated: true` means some lists were capped at 50 rows; the
   deletion itself is not capped.

   Check every listing marked `remove_membership` that is **published** and
   where `otherMembers` is `false`: once the account is gone, that listing has
   no manager. See "Published listings" below and decide with the requester
   before you continue.

## Run the deletion

```sh
pnpm exec convex run --prod accounts/dataDeletion:deleteAccountData \
  '{"countryUserId":"<countryUsers id>","confirmEmail":"<account e-mail>"}'
```

- `confirmEmail` must match the account's e-mail (case-insensitive). It guards
  against a mistyped id (`CONFIRM_EMAIL_MISMATCH`).
- Each run deletes at most 200 documents and returns `{ "done": false, ... }`
  while work remains. **Re-run the same command until it returns
  `"done": true` and `"accountDeleted": true`.** Running it again afterwards is
  harmless: it returns `done: true` with nothing deleted.
- Every run returns what it did: `deleted` (count per table, `_storage` for
  files), `deletedListings` (kind, id, slug) and `removedMemberships` (kind,
  listing id, slug, status). Keep these outputs in the request ticket as the
  record of the deletion. Do not paste the person's data into the ticket.

## What is deleted

In this order:

1. **Draft listings the account alone manages.** A listing is deleted only if
   its `profileStatus` is `draft` **and** the account is its only member (no
   other membership row, whatever its status). Everything under it goes:
   - Professional: `professionalMembers`, `professionalProfessions`,
     `professionalSpecialties`, `professionalServices`,
     `professionalLanguages`, `professionalLocations` (and the `locations` row
     once nothing else uses it), `professionalServiceAreas`,
     `professionalContactMethods`, `professionalCompanyAffiliations` and their
     `professionalAffiliationBranches`, `professionalClaims`,
     `professionalVerificationRequests` with their
     `professionalVerificationEvidence` **and the uploaded files**,
     `professionalVerificationEvents`, `professionalStatusEvents`,
     `listingRequests` with their `listingRequestEvents` and attachment files,
     `listingQualityIssues`, `listingNameKeys`.
   - Company: `companyMembers`, `companyInvitations`, `companyCategoryLinks`,
     `companyServices`, `companyEquipment`, `companyBranches` with their
     `branchContactMethods`, `professionalAffiliationBranches` and `locations`,
     `companyServiceAreas`, `companyContactMethods`,
     `professionalCompanyAffiliations` (and their branches), `companyClaims`,
     `companyVerificationRequests` with `companyVerificationEvidence` and
     files, `companyVerificationEvents`, `companyStatusEvents`,
     `listingRequests` (+ events, files), `listingQualityIssues`,
     `listingNameKeys`.
   - **Every Lead addressed to the draft**, with its `leadNotes`,
     `leadFollowUps`, `leadStatusEvents`, `leadActivityEvents` and
     `leadSpamEvents`.
2. **Memberships on every other listing** (`professionalMembers` /
   `companyMembers` rows of this account). The listing itself is kept.
3. **Leads the account sent as a visitor** (`leads.requesterCountryUserId`),
   with their notes, follow-ups and events. These Leads disappear from the
   receiving provider's inbox.
4. The account's own **claims** (`professionalClaims`, `companyClaims` where it
   is the claimant), **verification upload grants**, **suspension history**
   (`countryUserStatusEvents`) and a suspended **Editorial Studio membership**
   with its permissions.
5. **Convex Auth rows**: `authSessions` with their `authRefreshTokens`,
   `authAccounts` with their `authVerificationCodes`, and the `users` row.
6. The **`countryUsers`** row, last.

All reads use indexes and fixed-size batches; nothing scans a whole table.

## What is kept, and why

### Published listings

Published listings (and listings that are `pending_review`, `suspended` or
`archived`) belong to the directory. This runbook **never deletes them**. It
only removes the account's membership, so the person loses access and the
listing no longer points to them.

- If the account was the listing's **only manager**, the listing stays public
  with nobody to manage it, and new Leads would reach nobody. Decide with the
  requester:
  - the listing should stay (for example, a clinic with a new owner who will
    claim it): leave it, or
  - the listing should go: unpublish or archive it from its admin page
    (`/espace/admin/professionnels/<slug>` or `/espace/admin/entreprises/<slug>`).
    If the person also wants the public listing removed, record it as a
    removal request in `/espace/admin/demandes`.
- Drafts shared with **other members** are kept for those members. Only the
  account's membership is removed.

### Leads addressed to kept listings

Leads sent **to** a kept listing are the listing's records, not the deleted
account's, and are **retained** with the listing for its other members (or for
whoever claims it next). This includes notes, follow-ups and history written by
the deleted account on those Leads:

- notes, status events and activity events keep the author's display name
  stored on each record when it was written, and a reference to an account id
  that no longer exists;
- Company Leads that were assigned to the deleted member keep that member id
  and are shown as assigned to an inactive member; reassign them from the
  company's Lead inbox if needed.

If the person asks for their name to be removed from those records too, edit
the `authorDisplayName` / `actorDisplayName` fields in the dashboard, or delete
the specific notes there. Leads sent by visitors are the visitors' data: do not
delete them because a provider leaves.

### Other retained records

| Record | Why it is kept |
| --- | --- |
| `authorizationAuditEvents` | Administrative audit trail. It holds ids only, no personal data. |
| Verification requests and evidence the account submitted for a **kept** listing | They justify the listing's verification status. Delete the evidence files by hand only if the requester asks and an administrator agrees the verification no longer needs them. |
| `leadSubmissionTokens` of deleted Leads | Idempotency tokens with no personal data and no index by Lead. They point to a deleted id and are harmless. |
| `emailSendLimits`, `leadRateLimits`, `publicRequestRateLimits`, `authRateLimits`, `authVerifiers` | Short-lived counters and sign-in state keyed by digests or opaque values. They expire on their own. |
| `companyInvitations` sent **to** the person's e-mail for companies they did not join | There is no index by e-mail alone. They expire; revoke a pending one from the company's members page if needed. |
| `administrativeInvitations` | The account had no administrative access when deleted; old invitations hold the e-mail and expire. Revoke a pending one from `/espace/admin/equipe`. |
| `listingRequests` the person sent through the public form about **other** listings | They are not linked to the account. Handle them like any other request in `/espace/admin/demandes`. |

### Outside Convex

The e-mail provider keeps delivery logs of messages sent to the person
(sign-in codes, invitations, Lead notifications), and the hosting provider
keeps request logs. Neither is linked to the Convex records. Follow those
providers' own retention and deletion settings if the request covers them.

## After the deletion

1. Confirm the last run returned `"done": true, "accountDeleted": true`.
2. Run the preview again: it returns `null` for a deleted account.
3. Reply to the requester from the data-rights address: say what was deleted
   and, if any listing was kept (published or shared), say so and why.
4. Close the ticket with the run outputs attached.

## Errors

| Error code | Meaning | What to do |
| --- | --- | --- |
| `ACCOUNT_STILL_ACTIVE` | The account is active. | Suspend it from its admin page, then re-run. |
| `ACCOUNT_HAS_ADMIN_ACCESS` | The account has a role, a permission or an active Studio membership. The message lists which. | Remove that access in `/espace/admin/equipe`, then re-run. |
| `CONFIRM_EMAIL_MISMATCH` | `confirmEmail` is not the account's e-mail. | Check the id and the e-mail. |
| `CONFIRM_SLUG_MISMATCH` | `confirmSlug` does not repeat `listingSlug` (provider Lead data). | Check the slug. |
| `LISTING_NOT_FOUND` | No listing of that `kind` has this slug. | Check the kind and the slug. |
| `REQUESTER_REQUIRED` | Neither `email` nor `countryUserId` was given. | Pass at least one. |

## Lead retention and Lead-only requests

Leads are not kept forever. The retention period is `leadRetentionMonths` in
`config/country.ts` (24 months), counted from a Lead's **last activity**
(`leads.lastActivityAt`: submission, status change, note, follow-up,
assignment or spam decision). The privacy notice states the same period.

- **Daily sweep.** The cron "delete leads past retention" (02:30 UTC) runs
  `leads/retention:sweepExpiredLeads`. It deletes expired Leads with their
  notes, follow-ups, status, activity and spam history, at most 400 documents
  per run, and schedules itself again until nothing expired is left. Nothing
  to do by hand.
- **Older Leads.** Leads written before retention existed have no
  `lastActivityAt` and are skipped until the one-off backfill in
  [the release runbook](release.md#post-deploy-steps) has run.

The functions below are internal, like the account deletion: the same admin
gate applies. Use them when a person asks only for their **Lead data** to be
deleted, without deleting an account.

### A visitor's requests

A visitor may ask for the requests they sent to be deleted. Confirm the
request comes from the address used on the Lead (or from the signed-in account
that sent it), then preview and delete by e-mail, account id, or both:

```sh
pnpm exec convex run --prod leads/retention:previewRequesterLeadData \
  '{"email":"<visitor e-mail>"}'
pnpm exec convex run --prod leads/retention:deleteRequesterLeadData \
  '{"email":"<visitor e-mail>"}'
```

Use `"countryUserId":"<countryUsers id>"` instead of, or with, `email` for
requests sent while signed in. Re-run the delete until it returns
`"done": true`. The e-mail match is exact after trimming and lower-casing.

### A provider's Lead data

A listing's owner may ask for all Leads addressed to their listing to be
deleted (the listing itself stays). Confirm the requester is an active owner,
then:

```sh
pnpm exec convex run --prod leads/retention:previewProviderLeadData \
  '{"kind":"professional","listingSlug":"<slug>"}'
pnpm exec convex run --prod leads/retention:deleteProviderLeadData \
  '{"kind":"professional","listingSlug":"<slug>","confirmSlug":"<slug>"}'
```

`kind` is `professional` or `company`. `confirmSlug` must repeat the slug
(`CONFIRM_SLUG_MISMATCH` otherwise). Re-run until `"done": true`.

## Tests

`convex/accounts/dataDeletion.test.ts` covers the refusals, a full deletion
(sole-owned draft deleted with its Leads, files and auth rows; shared draft and
published company kept with only the membership removed; Leads the account sent
deleted) and the batching (`done: false` until finished, at most 200 documents
per run). `convex/notifications/notifications.test.ts` covers the retention
sweep and a visitor's Lead data request. Run them with `pnpm test:backend`.

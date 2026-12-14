# Morocco provider role audit

**Audit date:** 10 December 2026
**Code audited:** `origin/backend` at `906a30f`, which includes PR #18 (account suspension). Earlier passes ran on `dc18f14` (PR #17).
**Scope:** the professional (provider) journey in `apps/morocco`, for both a Professional and a Company with owner, manager, sales and staff roles.
**Audit only:** no code was changed.

## How this was checked

- **Code read** for every step of the journey: Convex functions, workspace components, public profile, and the messages files. Every finding below has a file reference, and the key ones were re-checked by hand.
- **Automated suites on a local anonymous Convex deployment**, never production:
  - On `dc18f14`: `pnpm --filter @annuaire-sante/morocco test:backend` passed 332/332, and `test:e2e` passed 22/22. The e2e run covers onboarding to publication, claims, verification, CRM, the Company team on mobile, lead spam and loading states.
  - On `906a30f`: `test:backend` passed 337/337, and `test:e2e` passed 23/23, including the new `account-suspension.spec.ts`.
- **Not done:** manual exploratory clicking in a browser. Mobile and RTL conclusions come from the e2e specs, which use 390 px viewports and AR pages, plus a code scan. The scan found no physical `left`/`right`/`ml`/`mr` classes in the provider workspace, and directional icons carry `rtl:` flips.
- **Translations:** FR, AR and EN each have 2,981 keys with identical key sets. The only AR strings identical to FR are format strings such as `{type} · {status}`. No hard-coded UI strings were found in provider components.
- **Already logged elsewhere:** issues listed in `docs/launch-qa.md` (m1–m14) and `docs/lead-spam.md` are not repeated here.

## Severity scale

- **Blocker:** a real Moroccan provider cannot complete a core task at launch, or there is a trust, privacy or legal exposure.
- **Should-have:** fix before launch if at all possible; launching without it costs leads, trust or support time.
- **Later:** worth doing, not needed for launch. Subscriptions, payments, featured listings and analytics appear only here, as AGENTS.md requires. They are not recommended for building.

---

## Blockers

### B1. Providers are never told that a Lead arrived

**What happens:** `submitPublicLead` (`convex/leads/mutations.ts`, around lines 153–311) inserts the Lead and returns. Nothing is scheduled; there is no `ctx.scheduler` call anywhere in `convex/leads/`. Resend is used only for sign-in codes (`convex/auth.ts:52`) and Company Invitations (`convex/companies/invitations.ts:175`). The only cron is the verification-upload sweep (`convex/crons.ts`).

**Effect:** a provider sees a Lead only if they happen to log in, so patient requests go unanswered.

**Repro:** submit the public form on a published, managed listing. The owner receives no email and no notification.

**Fix:** schedule an action from `submitPublicLead` that emails the active owners and managers (and, for a Company, the assigned Sales member) through `sendTransactionalEmail`. The email should say only that a new request arrived and link to the inbox. No Lead PII in the email.

### B2. Leads sent to unmanaged listings are stored where nobody can read them

**What happens:** `LeadContactForm` renders on every published profile (`components/professional/professional-profile.tsx:255`, `components/company/company-profile.tsx:283`). The mutation only checks `profileStatus === "published"` (`convex/leads/mutations.ts:257,278`).

**Why it matters:** a published listing with zero members is the normal state for admin-created and imported listings, which is most of the directory at launch. Their Leads are unreadable, yet the visitor is told the request was sent. A future Claimant then inherits a stale backlog of personal data.

**Repro:**
1. Admin creates and publishes a Professional with no members.
2. A visitor submits the form and sees the success message.
3. No account can open the Lead.

**Fix:** when the target has no active owner or manager, do not offer the form. Show the public phone/WhatsApp instead, plus a "this listing is not managed yet" note. Leads already stored for such listings need a decision (for example, purge them).

### B3. A forgotten password locks the provider out, and the email-code fallback opens a second, empty account

**What happens:** sign-up defaults to email and password (`components/auth/auth-panel.tsx:275`). There is no password-reset flow anywhere in `convex/auth.ts`, the auth components or the messages. The only other way in is the email code, and that is deliberately a separate identity:
- The custom `createOrUpdateUser` callback inserts a new `users` row whenever no account exists for that provider (`convex/auth.ts`, comment "Email-code sign-in owns a separate identity…"). The custom callback bypasses Convex Auth's default verified-email linking.
- `findCountryUserForAuthenticatedUser` matches only by auth subject or auth user, never by email (`convex/users/helpers.ts:71-91`).
- So `ensureCurrentUser` creates a new active `countryUsers` row with the same email (`convex/users/mutations.ts:75-96`).

**Repro:**
1. Sign up with a password and create a Professional.
2. Sign out, choose "Se connecter avec un code envoyé par e-mail" with the same address, and enter the code.
3. You land in an empty account showing the same email. The listing and its Leads are unreachable, and the user cannot recover them.

**Same root cause, suspension bypass (PR #18):** a suspended password account can request an email code for the same address and get a fresh, active account. It can then create new listings and submit Leads as a signed-in user.

**Status:** checked in code, including the `@convex-dev/auth` linking logic. Not reproduced in a browser.

**Fix:** decide one identity per verified email. Either add a reset-by-email-code flow for password accounts, or link an email-code session to the existing Country User that has the same verified email. In both cases a suspended Country User must stay suspended whichever way they sign in. This needs care, because CONTEXT.md forbids linking an unverified password identity by email alone (see S17).

### B4. The verified badge survives any edit, including a change of name

**What happens:** `updateProfessionalProfile` (`convex/professionals/mutations.ts:169-204`) and `updateCompanyProfile` (`convex/companies/mutations.ts:115-134`) patch `displayName` and the narratives directly. They never touch `verificationStatus` or `profileStatus`. Published pages are `force-dynamic`, so the change is live at once.

**Repro:**
1. Take a published listing with `professional_verified` named "Dr A".
2. As its owner, rename it "Dr B" and save.
3. `/fr/professionnel/<slug>` now shows "Dr B" with the « Vérifié » badge. No administrator ever saw the change.

**Fix:** treat the identity fields (display name, and probably the primary profession) as verification-sensitive. Either drop to `unverified` or `identity_verified` on change and record a status event, or queue the change for review. Other edits can stay live.

### B5. No privacy page, and no channel for providers to exercise their Law 09-08 rights over their own data

**What happens:**
- The footer "Politique de confidentialité" and legal links are in-page anchors with no target page (`components/footer/footer-bottom-bar.tsx:10-13`).
- A provider has no delete-account, export or change-email feature. The only user mutations are `ensureCurrentUser` and `updateMyPreferences` (`convex/users/mutations.ts`).
- The public removal-request form accepts only published listings (`convex/listingRequests/mutations.ts:117`). It covers neither account data, draft listings, nor Lead data.
- Nothing ever deletes Leads, notes or follow-ups.

**Minimum fix for launch:**
- a real privacy notice page in FR/AR/EN;
- a documented contact address for data-rights requests, which the suspension notice can also use (see S20);
- an admin runbook for deleting an account, its draft listings and its Lead data.

Self-service account deletion can follow (S8).

**Note:** Morocco's CNDP declaration and privacy notice are legal prerequisites. Confirm the wording with whoever owns compliance.

---

## Findings by journey step

### 1. Sign-up and onboarding

**Works:**
- **Email codes:** 10 hex characters, valid for 10 minutes, sent through Resend with an idempotency key, in a trilingual email.
- **Code rate limits:** 1 per minute and 5 per hour per address, plus 200 per hour overall (`convex/auth.ts:73-75`).
- **Errors are generic,** including for an address that already exists.
- **Without Resend** the email-code option is hidden (`convex/users/emailCode.ts`).
- **Onboarding:** asks for a name and slug, then creates a draft plus owner membership atomically, as CONTEXT.md describes. "Plus tard" creates nothing, and admin accounts are refused.
- **After creation** the provider lands on `/espace/<type>/<slug>?created=1` with a "complete the essentials, then submit" notice.
- **Post-login:** a non-admin lands on `/espace`. A new account is sent to `/espace/compte`, an "account-ready" state. A provider with a Professional and a Company opens the first listing and gets an activity switcher in the sidebar.

| ID | Severity | Finding | Evidence / repro |
| -- | -------- | ------- | ---------------- |
| B3 | Blocker | No password reset; the email-code login creates a second, empty account. | See above. |
| S3 | Should-have | **Onboarding encourages duplicates.** Creation checks only the slug. On a collision the user is offered `slug-2` instead of "this listing exists, claim it". CSV imports collide exactly this way. The key `claimExistingHelp` is defined but never used. | `convex/professionals/selfService.ts:86-144`, `convex/companies/selfService.ts:101-144`, `convex/providers/slug.ts:23-36`. Repro: import "Ahmed Benali", then onboard as "Ahmed Benali": you are offered `ahmed-benali-2`. |
| S3b | Should-have | **Slugs are hard to set for Arabic names or by hand.** An Arabic-only name produces an empty slug, so Create stays disabled and no message explains why. A hand-typed slug is not normalized (`Dr-Ahmed` is rejected as `invalidSlug`). The suggestion is plain text, not a button. The live-availability queries `suggestMy*Slug` exist but nothing calls them. The slug can never be changed afterwards. | `components/workspace/onboarding-flow.tsx:230-241` |
| S17 | Should-have | **Password sign-up never checks the email address.** Anyone can register a doctor's address and create draft listings under it. Publication and Claims are reviewed, which mitigates this. | `convex/auth.ts:16-43` (no `verify`) |
| S18 | Should-have | **No cap on listings per account.** Creation has no rate limit or cap. Memberships beyond 32 Professionals or 64 Companies silently drop out of the sidebar and access checks. Draft slugs are permanent, so a script can squat real doctors' slugs. | `convex/workspace/queries.ts:55-75` |
| L | Later | The Company form's slug hint shows a `/professionnel/…` URL instead of `/entreprise/…`. | `provider.slugHint` |
| L | Later | If Morocco account provisioning fails (for example `AUTH_EMAIL_REQUIRED`), the error is swallowed and `RequireAuth` shows a skeleton forever. | `components/providers/convex-client-provider.tsx:38-40`, `require-auth.tsx:77` |

### 2. Finding and claiming an existing listing

**Works:**
- The Claimant comes from the session, and an open claim is reused idempotently.
- Approval is atomic: it rechecks claimability and supersedes competing claims.
- The rejection reason and information requests are shown to the claimant. After approval a "Gérer la fiche" link appears. Withdraw and respond exist for both listing types.
- e2e covers reject, then reclaim, then approve for a Professional (`e2e/launch-qa.spec.ts:188`).

| ID | Severity | Finding | Evidence / repro |
| -- | -------- | ------- | ---------------- |
| S1 | Should-have (top) | **No "Revendiquer cette fiche" entry on public profiles.** The only call to action is the 09-08 correction/removal link, so a doctor who finds their own profile is steered into the objection form. `ClaimsWorkspace` reads no `?slug=` parameter, so a link could not prefill the listing anyway. | `professional-profile.tsx:256`, `company-profile.tsx:284`, `claims-workspace.tsx:80-107` |
| S2 | Should-have | **No notification when a Claim (or Verification) is decided or needs information.** No email is sent, and `/espace` shows no pending status. A `needs_more_information` Claim stalls silently. The copy itself says to check the page for the decision. | `convex/claims/mutations.ts:265-524`, `convex/verification/mutations.ts:699-970` |
| S16 | Should-have | **Claims accept text only.** An admin who asks for a CNOM card or an RC extract cannot receive it in the app. | `convex/claims/mutations.ts:32-37,217-263` |
| S3c | Should-have | **Dead ends.** "Not found" offers no create-listing link. Drafts, including every CSV-imported listing, are not claimable and nothing explains why. "Already managed" offers no dispute or contact route. | `claims-workspace.tsx:236-239,536-539`; `convex/listingImports/mutations.ts:62,103` |
| L | Later | Withdraw has no confirmation. The rejected text does not say the user can claim again. Each new information request overwrites the previous answer. A claim whose listing is later unpublished stays "En examen" indefinitely. After approval the search shows "Déjà gérée" instead of "Gérer". `getMyClaims` throws past 100 claims. | `convex/claims/helpers.ts:283-298`, `convex/claims/queries.ts:249-257` |
| Note | Product decision | A Company Claim records owner, manager or representative, but approval always grants `owner`. This matches CONTEXT.md; confirm it is intended. | `convex/claims/helpers.ts:355-389` |
| Coverage | — | There is still no `convex/claims/*.test.ts`, and no browser coverage of Company claims, request-info or withdraw (as launch-qa notes). | — |

### 3. Creating a new listing versus claiming one

Both paths exist: onboarding creates a draft, and a Claim takes over a published, unmanaged listing. Nothing joins them (S1, S3, S3c), and the public "Ajouter mon activité" call to action always leads to creation (`components/home/hero.tsx:95`).

### 4. Self-service profile editing

Owners and managers can edit (`requireProfessionalManageAccess` / `requireCompanyManageAccess`). Company Sales and Staff are denied. **Every edit to a published listing goes live immediately, without review.**

| Section | Editable by | Live without review? | Public? |
| ------- | ----------- | -------------------- | ------- |
| Display name | owner/manager | yes (see B4) | yes |
| Slug | nobody after creation | — | URL |
| Headline and bio (FR/AR/EN) | owner/manager | yes | only in the visitor's locale, with no fallback |
| Contacts (phone, WhatsApp, email, website; public or private) | owner/manager | yes | public, active ones only |
| Address (Professional Location / Branch) | owner/manager | yes | text only; no map, and lat/lng are never captured |
| Service areas | owner/manager | yes | yes |
| Profession / specialty / services; Company categories and services | owner/manager | yes | yes |
| Spoken languages (Professional) | owner/manager | yes | yes |
| Branches and Branch contacts | owner/manager | yes | when active and public |
| Equipment | owner/manager | yes | yes |
| Affiliations | owner/manager on either side, accepted by the other | once accepted | when both listings are published |
| Photo / logo | **not in schema** | — | no |
| Opening hours | **not in schema** | — | no |
| Qualifications, gallery | **not in schema** | — | no |
| Consultation fee, CNSS/AMO acceptance | **not in schema** | — | no |

**Fixture components:** `professional-availability`, `professional-qualifications`, `company-gallery` and about a dozen other `components/professional/*` and `components/company/*` files are fixture code that no page imports. The real pages (`professional-profile.tsx`, `company-profile.tsx`) render only real data from `convex/publicDirectory/present.ts`.

| ID | Severity | Finding | Evidence / repro |
| -- | -------- | ------- | ---------------- |
| B4 | Blocker | The verified badge survives a rename. | See above. |
| S4 | Should-have | **Phones must be typed in E.164.** `0661234567` and `06 12 34 56 78` are rejected with a request for +212, on the editor and on the public Lead form. Websites without a scheme (`www.x.ma`) are rejected too. Normalize using the phone prefix from Country Configuration. | `convex/providers/contactValidation.ts:5,44-48`; `contact-method-form.tsx:179`; `lead-contact-form.tsx:185-193` |
| S5 | Should-have (product call) | **Addressed:** Profile Images (photo/logo) and weekly Opening Hours are in place (`convex/listingMedia`, `convex/openingHours`). ~~No photo/logo and no opening hours.~~ Directory visitors expect both. Fee, CNSS/AMO, qualifications and gallery are Later. | `convex/professionals/validators.ts:39-54`, `convex/companies/validators.ts:55-68` |
| S6 | Should-have | **Providers are never told why a listing was suspended, archived or not published.** For `pending_review` an admin can only publish, suspend or archive; there is no "request changes" with a reason. Reasons are stored in `*StatusEvents`, but only admin screens read them. Archiving is effectively the reject path, and it leaves the listing permanently read-only. | `admin-listing-status-actions.tsx:28-40`; `provider-overview-cards.tsx:122`; `provider-admin-history.tsx` (admin only) |
| S7 | Should-have | **Providers cannot unpublish or archive their own listing, or delete a draft created by mistake.** Self-service has only submit and withdraw-from-review. | `convex/professionals/selfService.ts:146-184`, `convex/companies/selfService.ts:146-184` |
| S13 | Should-have | **The Professional checklist marks "contact" done when no contact is public.** New contacts default to private. The Company checklist correctly counts public ones. Result: a "complete" profile is published with no contact block. | `professional-overview.tsx:103` vs `company-overview.tsx:47`; `contact-method-form.tsx:104-109` |
| S14 | Should-have (product call) | **No narrative fallback across locales.** A French-only bio leaves `/ar` and `/en` with no About section. The checklist counts the intro only when it is in French, so an Arabic-only provider stays "incomplete". | `convex/publicDirectory/present.ts:42-49`; `professional-overview.tsx:97`, `company-overview.tsx:42` |
| S19 | Should-have | **`publishProfessional` has no revision check.** An admin can publish content edited after they opened it. Companies already use `expectedRevision`. | `convex/professionals/mutations.ts:245-259` vs `convex/companies/publicationReview.ts` |
| L | Later | A completely empty listing can be submitted for review. | `submitMy*ForReview` |
| L | Later | An archived Professional's contacts, relations and coverage stay editable (no public impact). | `convex/professionals/contacts.ts:13,61`, `relations.ts:22`, `coverage.ts:174` |
| L | Later | No map; lat/lng are accepted but never captured or shown. | — |
| L | Later | No change history visible to providers; content edits are not logged at all. | `listProfessionalHistoryAdmin` is admin-only |

### 5. Verification

**Works:**
- Lifecycle: draft, pending, information requested, decision; the level is re-checked at every step.
- Files: PDF, JPEG, PNG or WebP, 5 MB each, at most 6 per request, with upload grants and a cleanup sweep.
- Resubmission after rejection works.
- Managers see "owner only".
- The badge shows only for `professional_verified` or `company_verified`.
- e2e covers the full workflow for both listing types, including revocation.

| ID | Severity | Finding | Evidence |
| -- | -------- | ------- | -------- |
| S2 | Should-have | No decision notification (as for Claims). | — |
| S15 | Should-have | **The evidence copy is generic.** It never mentions the CNOM/Ordre number, INPE, Ordre des pharmaciens, or ICE/RC/patente. There are no structured fields for a licence number or ICE. | `messages/*.json` `verification.workspace`; `convex/verification/validators.ts:22-32` |
| L | Later | `professional_verified` needs only a licence file, not an identity document, so admins must match the uploader to the licence by hand. | `convex/verification/mutations.ts:52-63` |
| L | Later | `VERIFICATION_UPLOAD_RATE_LIMITED` is not mapped and shows as a generic error. Draft requests and their evidence never expire. | `lib/verification-errors.ts:3-20` |

### 6. Company team management

**Works:**
- Owner-only invitations. The token sits in the URL fragment and only its digest is stored. Links expire after 7 days.
- Rate limits per company, per owner, per address and globally. Resend uses idempotency keys, and the delivery status is shown.
- Acceptance requires a verified email-code session for the exact invited address, and an admin account is refused.
- A second owner can be promoted, and the last owner is protected. Concurrent edits are guarded.
- Managers get a read-only roster.
- A suspended member opening a direct URL gets the access-denied card, not a crash.
- e2e covers assignment and mobile CRM access (`e2e/company-team.spec.ts`).

| ID | Severity | Finding | Evidence / repro |
| -- | -------- | ------- | ---------------- |
| S8 | Should-have | **The Staff role gives nothing.** Staff cannot open the dashboard, team or Leads, and the nav hides the Company. Repro: invite as Staff and accept; `/espace` shows no Company. Drop Staff from the invite choices or give it a capability. | `convex/workspace/queries.ts:194-195`, `domain/account-navigation.ts:119`, `company-invitations.tsx:18` |
| S8 | Should-have | **Owners can only suspend members, never remove them.** Suspended rows count toward the 64-member limit and block re-inviting that address (`INVITATION_MEMBER_EXISTS`). | `convex/companies/team.ts:79`, `invitations.ts:63-69` |
| S8 | Should-have | **No way for a member to leave voluntarily** (and none on Professional listings). | no mutation in `convex/companies/*` |
| S8 | Should-have | **The roster shows display names only, no email,** so an owner cannot tell who accepted which invitation. | `convex/companies/team.ts:52-62` |
| S9 | Should-have | **A Professional cannot add a manager (for example a secretary).** Only admins can add members to a Professional listing. Reusing the Company Invitation pattern would fit. | `convex/professionals/validators.ts:26-29`, `admin-listing-members.tsx` |
| L | Later | Ownership transfer is a manual two-step (promote, then demote yourself). Revoke has no confirmation. Expired invitations vanish silently. The email language follows the owner's locale. If Resend is down there is no copy-link fallback. | `company-invitations.tsx:84,129`, `invitations.ts:174,212` |

### 7. Provider CRM and Leads

**Works:**
- Every read and write is authorized against the exact target and membership, with a uniform `LEAD_NOT_FOUND`. Sales members see only Leads assigned to them.
- The inbox is paginated, counts are capped, and there is no unbounded `.collect()`. Search uses a search index that handles Arabic.
- Pipeline: drag and drop with a touch handle, plus a status-select fallback and live-region announcements.
- Notes, follow-ups, timeline, assignment and spam marking (PR #17) all work.
- Mobile inbox columns collapse; loading, error and empty states exist.
- e2e covers CRM notes and follow-ups for both listing types, plus spam marking.

| ID | Severity | Finding | Evidence / repro |
| -- | -------- | ------- | ---------------- |
| B1 | Blocker | No new-Lead notification. | See above. |
| B2 | Blocker | Leads to unmanaged listings are unreadable. | See above. |
| S10 | Should-have | **No WhatsApp reply link.** Lead detail offers only `mailto:` and `tel:`, though phones are already stored in E.164. | `components/workspace/leads/lead-detail-view.tsx:48-53` |
| S11 | Should-have | **Any Lead worker can edit or delete another member's note,** and the note keeps the original author's name. The activity log does record who edited. | `convex/leads/notes.ts:106-137` |
| S11b | Should-have | **Follow-up reminders are only displayed;** no email or cron delivers them. Sales members never see the reminders card. Reminders on spam-hidden Leads still show as overdue. | `convex/leads/followUps.ts:133-162` |
| S12 | Should-have | **The visitor gets no confirmation email,** and the success text sets no expectation of when the provider will reply. | `messages/fr.json` `leadForm.success` |
| S21 | Should-have | **No deletion or retention for Leads, notes or follow-ups** (see B5). | — |
| L | Later | Search matches the contact name only, not phone or email. No export. Leads assigned to a suspended Sales member stay assigned and are excluded from "Unassigned". | `convex/leads/queries.ts:171` |

### 8. Account settings, leaving, deletion and suspension

**Works:**
- Display name (1–100 characters, checked on the server) and preferred language save correctly.
- Email and account reference are shown read-only. Sign-out is in the sidebar, and `compte/error.tsx` handles load errors.

**Suspension (PR #18, checked on `906a30f`) works:**
- `ACCOUNT_SUSPENDED` is a distinct error code.
- `RequireAuth`, the sign-in panel, the navbar control, the add-activity link and the invitation page all show `AccountSuspendedNotice` instead of crashing.
- Public anonymous write paths refuse a suspended session.
- A suspended owner no longer counts toward the last-owner guard (`convex/companies/helpers.ts:284-303`).
- Lead assignee candidates exclude suspended accounts (`convex/leads/helpers.ts:184-188`).
- e2e: `e2e/account-suspension.spec.ts`.

| ID | Severity | Finding | Evidence |
| -- | -------- | ------- | -------- |
| B5 | Blocker | No privacy page and no data-rights channel; no account deletion. | See above. |
| B3 | Blocker | **Suspension is bypassed by email-code sign-in** to a fresh account. | See above. |
| S7 | Should-have | No "leave this listing", no deleting a draft, no unpublishing (as in step 4). | — |
| S20 | Should-have | **The suspension notice gives no contact channel:** "contactez l'équipe" with no email or link. | `messages/fr.json` `accountSuspended.help` |
| S22 | Should-have (policy) | **A suspended sole owner's listing stays published and keeps accepting Leads that nobody can read** (the same effect as B2). Decide whether suspension should pause the Lead form, or have admins reassign members. | `convex/leads/mutations.ts` (published check only) |
| L | Later | Preferred language is stored but used nowhere (locale after login, emails). | `languageHint` admits this |
| L | Later | The `disabled` status still maps to `COUNTRY_USER_INACTIVE`, which the UI does not handle; nothing sets `disabled` today. Claims map `CLAIMANT_INACTIVE`, but not `ACCOUNT_SUSPENDED`, to a specific message. `RequireAuth` makes this unreachable in practice. | `lib/claim-errors.ts` |

### 9. Cross-cutting

- **FR / AR (RTL) / EN:**
  - Key parity is complete, and no hard-coded strings were found.
  - Directional icons flip with `rtl:`, and logical `start`/`end` classes are used throughout the provider workspace.
  - AR is covered by e2e for public profiles, suspension and admin pages. The provider workspace flows are tested in EN only.
- **Mobile:**
  - Tables hide secondary columns.
  - The pipeline scrolls horizontally and has a select fallback for touch.
  - e2e covers 390 px for CRM, verification, workspace review and the Company team.
  - Not covered: the listing editors (contacts, locations, branches, equipment) at mobile width, and any tablet width.
- **Empty, error and loading states:** present for every provider route checked. `e2e/loading-states.spec.ts` covers the pipeline and settings skeletons. One gap: the endless skeleton on provisioning failure (step 1, Later).
- **Permission edges:**
  - Staff gets nothing (S8).
  - A removed or suspended member gets a clean denied card.
  - A suspended account sees the suspension notice everywhere.
  - Admin accounts are refused in onboarding, claims and invitations.
  - A manager cannot verify (owner only).
- **Provider-visible audit and history:** none.
  - Status reasons and status history are admin-only (S6).
  - Content edits are not logged.
  - Lead activity history is the only provider-visible history.
- **Later only, per AGENTS.md (not recommended for building now):** subscriptions, payments, featured or sponsored listings, analytics for providers (profile views, Lead conversion), and a Lead export.

---

## Suggested build PRs

**PR 1: Provider trust and access**
- B3: one identity per verified email (account recovery), with suspension holding across sign-in methods.
- B4: drop verification on an identity edit, or send the edit to review.
- B5: privacy page, data-rights contact, admin deletion runbook.
- S1, S3, S3b, S3c: "claim this listing" CTA with `?slug=` prefill, an existing-listing check in onboarding, and next-step links on dead ends.
- S6 and S7: admin "request changes" with the reason shown to the provider; provider unpublish, archive and delete-draft.
- S8 and S9: remove and leave membership, email in the roster, decide on Staff, Professional manager invitations.
- S13 and S20 (small).

**PR 2: Provider communications and Lead handling**
- B1: new-Lead email to owners, managers and the assignee, with no PII.
- B2 and S22: gate the Lead form on an active owner or manager, and decide what happens to Leads already stored.
- S2: Claim and Verification decision and request-info emails, plus a pending indicator on `/espace`.
- S4: phone normalization from Country Configuration, used by the editor and the Lead form.
- S10, S11, S11b, S12: WhatsApp link, note authorship, reminder digest, visitor expectation copy.
- S21: Lead retention and deletion.

**Kept separate as product decisions before building:**
- S14 (locale fallback) and S15/S16 (Moroccan evidence fields, Claim attachments). S5 (photo/logo, opening hours) has since been built.
- S17–S19 are small hardening items that fit either PR.

## Validation record

| Commit | Command | Result |
| ------ | ------- | ------ |
| `dc18f14` | `test:backend` | 332 passed |
| `dc18f14` | `test:e2e` (local anonymous Convex) | 22 passed |
| `906a30f` | `test:backend` | 337 passed |
| `906a30f` | `test:e2e` (local anonymous Convex) | 23 passed (includes `account-suspension.spec.ts`) |

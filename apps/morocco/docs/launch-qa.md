# Morocco launch-readiness QA

**Audit date:** 9 December 2026
**Code audited:** `1e7ff5e` (Separate administrative accounts from provider accounts) plus the fixes listed below
**Environment:** a local anonymous Convex deployment, `next dev` for exploration and `pnpm test:e2e` (production build) for the browser suite

This audit covers roadmap step 5 for the Morocco Country Application:

- discovery → profile → Public Lead Submission → Provider CRM
- Provider Onboarding → listing editing → publication → public profile
- Claims and Verification
- Administrative Workspace authorization and account separation
- SEO
- Lead privacy

It does not cover the Vercel deployment, monitoring, or rollback, which belong to the release-pipeline work.

## Summary

- **No blockers remain in the code.** One data-dependent risk (M1) needs a release check on the production deployment.
- **Three findings were fixed on this branch, each with tests:** F1, F2 and F3.
- **Open findings:** 3 major and 14 minor, listed below with repro steps.

## Fixed on this branch

| ID | Severity | Finding | Commit |
| -- | -------- | ------- | ------ |
| F1 | Major (privacy) | **Submitting the public Lead form before hydration put the contact details in the URL.** The form had no `method`, so a submit before React hydrated fell back to a native GET. On a slow network or after a failed bundle load, this copied the visitor's name, email, phone and message into the page URL, browser history and CDN request logs. Reproduced: `…/professionnel/<slug>?hp_chk=&contactName=No+Script+Visitor&contactEmail=…&message=…`. The form now uses `method="post"` and its submit button stays disabled until hydration. | `5c9a388` |
| F2 | Major | **Verification evidence with a non-ASCII file name could not be downloaded.** The route wrote the raw file name into `Content-Disposition`. An Arabic, accented or emoji name made the `Headers` constructor throw, and the catch-all returned **403** to the owner and to reviewers. The header now has an ASCII fallback plus an RFC 6266 `filename*` value (`lib/content-disposition.ts`). | `742928d` |
| F3 | Major (mitigation) | **No way to find accounts that already held both administrative access and a membership.** This adds the internal release check `authorization/audit:listAccountSeparationConflicts` (see M1). | `03d20f3` |

### New and extended tests

- **`e2e/launch-qa.spec.ts`**, a new Playwright spec with four tests:
  - **Published Professional, end to end.** A Professional adds a public phone, a private email, a Physical Location and a City Service Area, submits for review, and an administrator publishes the listing. Before publication:
    - the profile returns 404
    - it is absent from `sitemap.xml`

    After publication:
    - the profile appears in the sitemap in FR/AR/EN
    - `robots.txt` disallows `/espace`, `/connexion`, `/studio` and `/recherche` in every locale

    On the public page in FR, AR (RTL) and EN:
    - `lang`/`dir`, the canonical URL, hreflang (`fr-MA`, `ar-MA`, `en-MA`, `x-default`) and `index, follow` are correct
    - the address and public phone are visible
    - the private email and account email appear nowhere in the HTML or JSON-LD
    - the AR mobile page has no horizontal overflow

    Workspace, settings, Lead and sign-in routes are `noindex, nofollow`.
  - **Lead submission before hydration.** Application bundles are blocked so React never hydrates. Pressing Enter leaves the URL with no query string, the button stays disabled, and no Lead is created. This test fails on `1e7ff5e`.
  - **Claims.** A Claimant claims a published, unclaimed Professional. The administrator rejects it, and the Claimant sees the reason. The Claimant reclaims, the administrator approves, and the Claimant gets **Manage listing** and the private dashboard. An administrator who opens `/espace/revendications` is sent to the Administrative Workspace.
  - **Admin route denial.** A signed-in non-admin opens all 13 `/espace/admin` routes, including detail routes:
    - no 5xx response
    - `noindex`
    - no admin navigation
    - either the denied card or a redirect out of the admin area

    Also covered:
    - the AR mobile denied page has no overflow
    - an anonymous visitor is redirected to `/connexion`
    - an administrator is redirected away from `/espace` and `/espace/onboarding`
- **`e2e/verification.spec.ts`**: the company run uploads an Arabic file name, checks `filename*`, and covers administrator revocation of the current verification. The revoked status disappears for the owner, and the reviewer can still download the evidence.
- **`lib/content-disposition.test.ts`** (unit) and a new account-separation audit case in `convex/authorization/accountSeparation.test.ts`.
- **`e2e/workspace.spec.ts`** opened a "Authorization change recorded" entry in the admin overview's 5-item Recent Activity preview. That entry only appeared there if few events had happened since `admin-team.spec.ts`, so it broke once more specs ran. The test now opens the newest entry.

### Validation on this branch

| Command | Result |
| ------- | ------ |
| `pnpm lint`, `pnpm typecheck` (repo) | Pass |
| `pnpm --filter @annuaire-sante/morocco test` | 174 passed |
| `pnpm --filter @annuaire-sante/morocco test:backend` | 275 passed (23 files) |
| `pnpm --filter @annuaire-sante/morocco test:e2e` | 17 passed, clean anonymous Convex deployment and production build |

## Open findings

### Blocker

None.

### Major

**M1. Accounts that held both admin access and a membership before `1e7ff5e` keep both.**
- **What happens:** separation is only enforced when something is written (`convex/authorization/accountSeparation.ts`). The provider-side permission helpers never check administrative access:
  - `requireCompanyMember`/`requireCompanyOwner`
  - `requireProfessional*`
  - the Lead helpers in `convex/leads/helpers.ts`

  The redirect away from `/espace` happens only in the browser (`components/workspace/account-workspace-shell.tsx`). An account granted both before the guards existed therefore keeps full Provider and private Lead access through direct Convex calls.
- **Repro:**
  1. On a deployment, give a Country User an owner membership.
  2. Insert a `country_admin` `roleAssignments` row for them, as data written before `1e7ff5e` would be.
  3. From a ConvexClient signed in as that user, call `api.leads.*` list/detail. **Expected:** denied. **Actual:** returns the Leads.
- **Release action:** run `npx convex run authorization/audit:listAccountSeparationConflicts` against the Morocco production deployment. It must return `{"conflicts": [], "truncated": false}`. Clear one side for any account it lists. Making the provider helpers refuse administrators is an optional follow-up as defence in depth.

**M2. Verification uploads are unlimited, and files that are never attached are never removed.**
- **Where:** `convex/verification/mutations.ts` (`generateVerificationUploadUrl`).
- **What happens:**
  - Any listing owner can mint unlimited upload URLs.
  - Size and type are checked only at attach time.
  - Nothing removes blobs that are never attached or that attach rejects. Anyone can become an owner through onboarding.
  - The type check trusts the declared and uploaded content type; there is no content sniffing.
- **Repro:**
  1. As an owner, call `generateVerificationUploadUrl` in a loop.
  2. POST large blobs to the URLs and never attach them.
  3. **Expected:** rejected or cleaned up. **Actual:** the files stay in `_storage` indefinitely.
- **Recommendation:** add a per-account mint rate limit and a scheduled cleanup of unattached `_storage` rows older than a short window.

**M3. Abandoned evidence is not deleted and the delete happens in the wrong order.**
- **Where:** `convex/verification/mutations.ts` in `attach*VerificationEvidence` (around lines 319 and 375).
- **What happens:** when a request already has 6 files, the code calls `ctx.storage.delete(args.storageId)` *before* it checks that the storage ID is unused and belongs to the caller, then throws. Convex rolls back storage deletes with a failed mutation, so this delete never takes effect, and the size, type and limit rejections leave their blobs behind.
- **Repro:**
  1. As an owner whose draft already has 6 files, attach a 7th upload.
  2. The call errors and the blob remains in `_storage`.
- **Fix:** check the storage ID first, and move cleanup to a scheduled internal mutation that does not throw (combine with M2).

### Minor

| ID | Area | Finding | Repro / location |
| -- | ---- | ------- | ---------------- |
| m1 | Privacy / abuse | Anonymous Lead submissions are rate-limited only per target (30 per hour). One script can stop every real visitor from contacting that Provider for an hour. | Call `submitPublicLead` anonymously 30 times with fresh tokens for one slug, and the next visitor gets `LEAD_RATE_LIMITED`. `convex/leads/mutations.ts` |
| m2 | Data retention | Nothing ever deletes rows from `leadSubmissionTokens` or `leadRateLimits`. They hold no PII but grow without limit. | `convex/schema.ts`; no cron |
| m3 | Verification | Approval does not recheck that the submitter is still the active owner. | Owner submits → membership archived or demoted → admin approves → status still raised. `convex/verification/mutations.ts` (approve) |
| m4 | Verification | The "approval must raise status" guard tests the result type, not whether the level went up. Approving an identity request on an already `professional_verified` listing marks the request approved and leaves the status unchanged. | `convex/verification/mutations.ts` (approve) |
| m5 | Verification | After 80 verification events on one target, revocation throws permanently. More than 40 retained requests break `getMy*Verification`. A safety action should not be capacity-gated. | `convex/verification/helpers.ts` (`MAXIMUM_VERIFICATION_EVENTS_PER_TARGET`) |
| m6 | Verification | A reviewer who knows an evidence ID can download evidence from a *draft* request, which the review queue deliberately hides. | `convex/verification/internal.ts` (admin branch ignores status) |
| m7 | Claims | There is no per-account claim cap. 32 throwaway accounts can fill a target's open-claim cap (`CLAIM_TARGET_LIMIT`) and block the real claimant. | `convex/claims/mutations.ts` |
| m8 | Claims / Verification | One missing target or claimant makes the entire admin queue page throw instead of skipping that row. | `convex/claims/queries.ts`, `convex/verification/queries.ts` (admin lists) |
| m9 | Admin | Many admin pages rethrow codes other than `FORBIDDEN`, such as `COUNTRY_USER_INACTIVE`. A suspended account opening `/fr/espace/admin/equipe` gets the error boundary instead of the denied card. Denied redirects also differ by page: some go to `/espace`, others to `/espace/admin`, others 404. No data leaks. | e.g. `app/[locale]/espace/admin/equipe/page.tsx`, `geographie/page.tsx`, `taxonomies/page.tsx`, `leads/page.tsx` |
| m10 | Admin | Granting `country_staff` or `platform_admin` with no permissions passes the grant guard. That account can still create a Professional and then appears both in the team list and as a Provider Member. | Owner grants `country_staff` → user calls `createMyProfessionalProfile` → succeeds. `convex/authorization/accountSeparation.ts` |
| m11 | Admin | The Professional detail page requires `professionals.manage`, while the module and its sidebar entry use `professionals.publish`. A worker with only `manage` can open the detail URL but has no sidebar entry and a back link that redirects them away. Not an escalation. | `convex/professionals/queries.ts` (`getProfessionalOverviewAdmin`) |
| m12 | Public profile | Profile and directory content renders inside `<Suspense>` streaming. Without JavaScript, the server HTML shows the skeleton and the real content stays in a hidden streamed node. Clients that run JS, including Googlebot, see the content. | Open `/fr/professionnel/<slug>` with JS disabled |
| m13 | Repo hygiene | `apps/morocco/.gitignore` ignores `*.test.ts`. Existing tests were force-added, so a new test file listed in the `test` script is silently left out of commits and breaks the command in a clean checkout. | `git check-ignore -v lib/content-disposition.test.ts` |
| m14 | Test hygiene | `e2e/admin-catalogs.spec.ts` hard-codes `http://localhost:3100` for canonical checks, so it fails against any other base URL. | `e2e/admin-catalogs.spec.ts` (`expectCanonical`) |

## Checked and passing

**SEO**
- Profile, Guide, Author and discovery pages emit a canonical URL, FR/AR/EN hreflang and `x-default`.
- Filtered and Search Result URLs are `noindex, follow`.
- Specialty × City, Equipment × City and Service × City pages enter the sitemap only with at least 3 providers, matching each page's own robots value.
- Guides follow the per-locale `searchVisibility`, and hreflang lists only published locales.
- `/espace`, `/studio`, `/connexion` and `/invitation` are `noindex, nofollow` and absent from the sitemap.

**Privacy**
- No public query, metadata, JSON-LD builder or sitemap reads Lead tables.
- There are no `console.*` calls outside tests.
- Lead errors are static.
- Inbox search stays in client state.
- `submitPublicLead` returns only `{ status: "received" }`.
- Admin Lead Oversight validators are explicit allowlists that exclude contact data, message, notes and follow-up text. The `crm.spec` browser test also checks this.

**Public Directory Read Model**
- Returns published entities only, including through affiliations.
- Contacts are limited to active and public ones. Branches must be active and public.
- Contains no IDs, account email, `authSubject`, membership, claim or evidence data.
- The badge shows only for `professional_verified` or `company_verified`.

**Lead isolation**
- Every Lead read and write checks the exact target and the caller's membership, and returns a uniform `LEAD_NOT_FOUND`.
- Sales members are limited to Leads assigned to them. Staff and administrators get nothing.

**Claims**
- The Claimant comes from the session only.
- The target must be published with zero active memberships, and administrators are refused.
- Approval is atomic: it rechecks claimability, supersedes competing claims and never touches publication or verification.

**Verification**
- Every provider action requires the owner, so managers are rejected. Every admin action requires `admin.verification.review`.
- Evidence is stored by storage ID only, re-authorized on every download, and served as an `attachment` with `private, no-store` and `nosniff`.

**Admin authorization**
- Every Convex function behind `/espace/admin` checks permissions on the server.
- Every path that creates or reactivates a membership runs `assertCanHoldProviderMembership`.
- Every path that grants admin access runs `assertCanHoldAdministrativeAccess`.

## Coverage still manual or missing

- **Company listing editing** (Branches, Branch contacts, equipment) has no browser test through to the public page. Company publication itself is covered by `workspace.spec.ts`.
- **Claims** have browser coverage for the Professional reject/approve path only. There is still no `convex/claims/*.test.ts` and no browser coverage for Company claims, request-info or withdraw.
- **Viewports and locales:** tablet widths are not covered. Provider workspace flows are tested in EN. AR (RTL) is covered for public profiles, admin Lead Oversight and the admin denied page.
- **Release checks run against this local environment only:** the Vercel Preview/Production builds, the effective `NEXT_PUBLIC_CONVEX_URL` per environment, and production indexing behaviour all need a separate check.

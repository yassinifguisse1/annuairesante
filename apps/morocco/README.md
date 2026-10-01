# Annuaire Santé Morocco

Country Application for Morocco. Isolated Next.js app, Convex deployment, and Country Configuration. Do not import from other country apps.

## Internal Editorial Studio (Step 11.3)

The Editorial CMS is a **fourth, separate surface** at `/{locale}/studio/**` for
the internal Annuaire Santé editorial/SEO team. It is **not** part of Country
Administration (`/espace/admin`), the Account/Provider Workspace (`/espace`), or
the public site, and it has its own security boundary.

**Two-layer authorization** (both required, enforced server-side):

1. An **active internal team membership** — `internalTeamMembers` (a new,
   separate table; not a Country role and not an admin permission). It stores no
   `authSubject`, email copy, or global role strings; `countryUsers` remains the
   sole authentication identity.
2. A required **editorial capability** — `editorial.read` (enter/read),
   `editorial.manage` (create/edit/submit), `editorial.publish`
   (publish/archive/indexability), held per-member in `internalTeamPermissions`.

`platform_owner`, `hasAdminAccess`, `platform.settings.manage`, and every other
Country Admin permission grant **no** Studio access. Studio capabilities are
never seeded into the admin `permissions` catalog, never returned by
`getMyAuthorization`/`getSecurityCatalog`, and never grantable through admin
delegation, so a Country Admin/Platform Owner cannot see, delegate, or
self-assign internal-team access. `convex/studio/helpers.ts`
(`resolveStudioAccess` / `requireStudioMember` / `requireStudioPermission`)
enforces both layers; `lib/studio-access.ts` gates every `/studio` route and
redirects a denied caller to the public site, never to `/espace/admin`. All
`/studio/**` pages are `noindex, nofollow`, excluded from the sitemap and public
hreflang.

### Internal-team bootstrap (development)

The first internal member is provisioned only through controlled deployment
access — an env-gated `internalMutation`, never a public mutation or admin UI:

```bash
npx convex env set STUDIO_BOOTSTRAP_AUTH_SUBJECT "<the initial member's authSubject>"
npx convex run studio/bootstrap:bootstrapInternalStudioOwner '{"authSubject":"<the same authSubject>"}'
npx convex env remove STUDIO_BOOTSTRAP_AUTH_SUBJECT
```

The bootstrap refuses once any active internal member exists and requires the
configured subject to match an active `countryUsers` record. It grants the
initial member all three editorial capabilities. Broader internal-team
management (invite/suspend/permission grants) is deferred to a later slice.

### Step 11.3 scope

This step delivers the Studio **security boundary + surface + BoardUI-inspired
UI foundation** (shell, navigation, Overview, Content inventory, Content editor
with per-locale FR/AR/EN + SEO controls, Review queue, Pillars, Media library,
Authors, Categories). The Studio screens currently render from clearly-marked
presentation fixtures (`components/studio/editorial-fixtures.ts`). The real
Studio read model, authorized editorial write mutations, the normalized Media
storage domain, live draft preview, and the isolated Studio audit projection are
the next slice; the Step 11.2 public editorial domain and published-only public
reads are unchanged.

## Admin analytics overview

`/{locale}/espace/admin` is the Morocco Platform Owner control center. It reads
small server-aggregated DTOs for Provider lifecycle/verification counts, the
Lead pipeline, moderation workload, monthly Provider creation, and monthly Lead
volume. The dashboard uses the narrow `admin.analytics.read` permission:
Platform Owner receives it from the seeded role; every other Admin needs an
explicit effective grant. Provider membership and Admin Lead oversight do not
imply analytics access.

Historical charts support fixed 6- and 12-month UTC calendar windows and label
creation counts as records created, not population growth. The optional recent
Lead panel reuses the bounded privacy-safe Admin oversight projection and is
shown only with `admin.leads.review`. It contains no contact values, messages,
Notes, Follow-ups, assignee identities, requester IDs, or authorization data.

The aggregate component, transactional maintenance, and development backfill
runbook are documented in `convex/README.md`. No cross-country data or shared
Convex deployment is involved.

## Lead milestone locked (Step 10.7)

The private Administrative Workspace now includes a dedicated, read-only Lead
oversight route at `/{locale}/espace/admin/leads`. It is protected independently
by `admin.leads.review`, uses URL-backed Provider-type and status filters, and
reads newest-first through bounded Convex cursor pagination. The permission is
inherited by Platform Owner and Country Admin under the current Morocco role
policy; Platform Admin and Country Staff remain default-deny unless explicitly
granted it.

The Admin projection is deliberately narrower than Provider CRM: it exposes the
Lead ID, safe Provider name/slug, target type, status, source, anonymous versus
authenticated requester classification, email/phone presence booleans, Company
assignment presence, and timestamps. It never exposes contact values, request
messages, Notes, Follow-ups, assignee identities, requester identifiers,
memberships, roles, permissions, Claims, Verification data, submission tokens,
or rate-limit records. The Admin surface has no mutation controls and grants no
Provider CRM access.

Step 10 is complete for the requested Leads + CRM foundation: schema and
privacy boundaries, public submission and anti-abuse, Provider Inbox/detail,
Pipeline/status concurrency, Notes/Follow-ups/Activity, Company assignment with
Sales assigned-only access, and Admin Lead Oversight. Lead deletion/retention,
reminder delivery, notifications, automatic assignment, workload analytics,
revenue/order features, and broader Admin case-management remain out of scope.

## Company Lead assignment and team CRM permissions (Step 10.6)

Company owners/managers retain Company-wide Inbox, Pipeline, status, Notes,
Follow-ups, and Activity access. They can assign, reassign, or explicitly
unassign a Company Lead to an active same-Company `owner`, `manager`, or `sales`
membership from the Lead detail Assignment section. Assignment has its own
optimistic-concurrency token and never changes `Lead.updatedAt`.

Active Sales members enter the Company CRM through “My Leads.” Inbox and all six
Pipeline columns query assignment indexes server-side and contain only their
current assignments; no Company-wide list is sent to the browser. For a current
assignment, Sales may update status and manage/read the existing Company Notes,
Follow-ups, and Activity. Reassignment, membership archival, Country User
suspension, or a role change to Staff revokes access on the next operation.
Staff and Admin-without-membership remain denied. Professional CRM is unchanged.

Assignment events (`lead_assigned`, `lead_reassigned`, `lead_unassigned`) appear
in the existing private timeline using safe member display names/roles only. The
UI is localized in EN/FR/AR, supports RTL, labeled native selects, explicit
unassign confirmation, visible keyboard focus, and announced result/conflict
states. No Admin oversight, invitation flow, analytics, notifications, or Lead
deletion is introduced.

## Notes, follow-ups & activity (Step 10.5)

The Lead detail view adds three private CRM sections (`lead-crm-sections.tsx`
composing `lead-notes-panel`, `lead-follow-ups-panel`, `lead-activity-timeline`)
below the existing header/contact/request; Inbox and Pipeline are unchanged.

- **Private notes**: add / edit / delete (with confirmation), plain‑text only,
  each edit/delete guarded by the note's own version (`CRM_STALE` conflict shown
  and reconciled reactively — independent of Lead status concurrency).
- **Follow‑ups**: schedule, reschedule, complete, cancel; a "Next follow‑up"
  summary; overdue is derived (`scheduled && dueAt < now`), not stored;
  completed/cancelled are terminal.
- **Activity timeline**: newest‑first merge of Lead received + Step 10.4 status
  changes + note/follow‑up events, with **Load more** per source and actor shown
  as “You”/“A workspace member” (never an ID). Note/follow‑up text renders as
  inert plain text (no HTML/Markdown).

All CRM data stays on the `noindex,nofollow` routes and never appears in URLs,
metadata, JSON‑LD, sitemap, or public DTOs. Step 10.5 adds no reminders,
notifications, Admin oversight, or Lead deletion; Step 10.6 later extends only
Company CRM through current assignment.

## CRM Pipeline (Step 10.4)

The Leads/CRM module inside each Provider Workspace adds a Pipeline view beside
the Step 10.3 Inbox, with an Inbox ↔ Pipeline switch:

- `/{locale}/espace/professionnel/{slug}/leads/pipeline`
- `/{locale}/espace/entreprise/{slug}/leads/pipeline`

The Pipeline shows six status columns (New, Contacted, Qualified, In progress,
Won, Lost); each column is an independent indexed, bounded, paginated query
(`by_{professional,company}_status_and_created`, load-more, page size 12) — never
a whole-table read or client-side grouping. Every card and the Lead detail carry
a keyboard-accessible status control (a `<select>` + explicit Move button; no
drag-and-drop). Status changes go through `updateProfessionalLeadStatus` /
`updateCompanyLeadStatus` (owner/manager only; sales/staff and Admin-without-
membership denied; cross-Provider/target rejected), guarded by optimistic
concurrency on the Lead's `updatedAt` (`expectedUpdatedAt`) — a stale write shows
a localized conflict and refreshes rather than overwriting — and each genuine
change writes one `leadStatusEvents` record atomically (same-status is an
idempotent no-op with no event). Transitions are a flexible graph, not a fixed
sequence. Convex reactivity moves a Lead between columns and updates Inbox
filters with no reload. Routes stay `noindex, nofollow`; no Lead PII in URLs.

Step 10.4 adds no notes, follow-ups, reminders, activity-timeline UI,
assignment, Company sales/staff access, Admin oversight, notifications, revenue,
or Lead deletion.

## Provider Lead Inbox (Step 10.3)

Each Provider dashboard now links to a private, read-only Lead Inbox:

- `/{locale}/espace/professionnel/{slug}/leads`
- `/{locale}/espace/professionnel/{slug}/leads/{leadId}`
- `/{locale}/espace/entreprise/{slug}/leads`
- `/{locale}/espace/entreprise/{slug}/leads/{leadId}`

Professional and Company owner/manager memberships may view only the Leads of
that exact Provider. Company sales/staff and Admin users without the matching
Provider membership remain denied. The inbox is newest-first, uses Convex-native
pagination capped at 24, and offers an indexed, URL-backed read-only status
filter without status counts. Detail pages display the private contact snapshot,
plain-text request, source, localized received time, and bounded attribution
labels. All routes inherit `noindex, nofollow`; Lead PII never enters URLs,
metadata, JSON-LD, logs, sitemap, or public queries.

Step 10.3 adds no status updates, notes, follow-ups, reminders, assignment,
deletion, Admin oversight, Company sales/staff access, or notifications.

## Public Lead submission (Step 10.2)

Published Professional and Company profiles carry a **Contact this
professional / company** form (`components/public-profile/lead-contact-form.tsx`)
that calls the public `leads/mutations:submitPublicLead` mutation. Anonymous and
authenticated Visitors both use it; the requester is resolved server-side (never
client-supplied). Required: name, message, and email OR phone. Anti-abuse:
honeypot (`hp_chk`, non-semantic to avoid autofill false positives) + client submission-token idempotency + fixed-window rate limits
(account and per-target) in dedicated `leadRateLimits` / `leadSubmissionTokens`
tables. The form is accessible (labels, `aria-busy`, `role="alert"`/`status`,
loading/disabled, RTL) and localized EN/FR/AR. Submission returns only a minimal
receipt; it never exposes or grants read access to private Lead data, and Step
10.1 provider-scoped read authorization is unchanged. See `convex/README.md`
for the full contract.

## Leads / Provider CRM foundation (Step 10.1)

`convex/leads` is the backend-only foundation for the future Provider CRM: a
private `leads` table (a discriminated union guaranteeing exactly one
Professional **or** Company target), stable status/source validators, an
anonymous-or-authenticated requester model, a preserved contact snapshot,
membership-only authorization helpers (`requireProfessionalLeadAccess` /
`requireCompanyLeadAccess` — active owner/manager of that exact Provider, never
Admin capability, not yet Company sales/staff), safe paginated read queries, and
a narrow private DTO. Lead contact data is private and never crosses the public
boundary. Public submission and the read-only Provider Lead Inbox now exist;
Provider-created Lead mutations and later CRM workflows remain out of scope.
See `convex/README.md` for the full contract.

## Admin configuration UI

The permission-aware Morocco Admin sidebar exposes Configuration modules only
when their routes and backend contracts are real. `geography.manage` enables
`/{locale}/espace/admin/geographie`; `taxonomy.manage` enables
`/{locale}/espace/admin/taxonomies`. Both screens reuse the existing bounded
active-catalog reads and permission-checked create/update/archive mutations,
remain `noindex, nofollow`, and are localized in French, Arabic, and English.

The Security group is also permission-aware. Roles & Permissions appears only
when the caller has both `platform.roles.manage` and
`platform.permissions.manage`; it is a read-only inspection of all seeded
administrative and Provider-workspace system roles and their permission
relationships. Audit appears only with
`platform.audit.read` and uses a newest-first, cursor-paginated, date-filtered
safe DTO. Neither screen exposes database IDs, auth subjects, account emails,
invitation records, or raw metadata. Worker roster and assignment management
remain intentionally absent because no bounded privacy-safe worker projection
is available in this scope.

## Provider workspace (Step 5.5)

Authenticated users manage listings in a **Provider Workspace**, not CRM.

| Route                                   | Purpose                                                  |
| --------------------------------------- | -------------------------------------------------------- |
| `/{locale}/espace`                      | Activity hub (`getMyProviderActivities`)                 |
| `/{locale}/espace/compte`               | Personal account settings and preferences               |
| `/{locale}/espace/onboarding`           | Choose Professional or Company, then name + slug         |
| `/{locale}/espace/revendications`       | Submit and follow private Claims for existing listings   |
| `/{locale}/espace/professionnel/{slug}` | Private Professional dashboard                           |
| `/{locale}/espace/professionnel/{slug}/leads` | Professional Lead Inbox                           |
| `/{locale}/espace/entreprise/{slug}`    | Private Company dashboard                                |
| `/{locale}/espace/entreprise/{slug}/leads` | Company Lead Inbox                                    |
| `/{locale}/espace/admin`                | Platform administration (moderation remains admin-owned) |
| `/{locale}/espace/admin/professionnels` | Professional inventory (`admin.providers.review`) and publication (`professionals.publish`) |
| `/{locale}/espace/admin/professionnels/{slug}` | Professional Admin detail |
| `/{locale}/espace/admin/entreprises` | Company inventory (`admin.providers.review`) |
| `/{locale}/espace/admin/entreprises/{slug}` | Company Admin detail |
| `/{locale}/espace/admin/revendications` | Review Claims with `claims.manage`                       |
| `/{locale}/espace/admin/roles` | Inspect system Roles & Permissions (both owner-only management permissions required) |
| `/{locale}/espace/admin/audit` | Inspect the privacy-safe authorization Audit (`platform.audit.read`) |

Public canonical URLs stay `/{locale}/professionnel/{slug}` and `/{locale}/entreprise/{slug}`. Workspace routes are `noindex, nofollow` and are not sitemap or hreflang landings.

Locales: `fr` (LTR), `ar` (RTL), `en` (LTR). Every workspace string exists in all three catalogs.

## Universal account dashboard

`/{locale}/espace` is the single personal dashboard for every authenticated
account. It renders the same composition for an Authenticated Visitor, a
Provider member, an administrator, or any combination.

**Authenticated Visitor / Client is a complete, permanent account state.** A
`countryUser` may permanently have **0 Professional memberships, 0 Company
memberships, and 0 admin permissions** and still have a fully useful account —
this represents the demand/client side of the platform (patient, family member,
equipment buyer/renter, home-care seeker, ordinary logged-in user). It is not an
incomplete account and it is never forced through Provider onboarding.

Registration creates only a Convex Auth identity plus a `countryUser`, then opens
`/espace`. It never asks the user to choose "Professional" or "Company" and never
creates a Professional, Company, membership, or role. **Professional and Company
are entities/memberships, never account types** — there is no `accountType`,
`userType`, `providerType`, `isAdmin`, or visitor/client role.

The dashboard is composed as: header → personal account (name, account email,
account settings) → Administration (only when `hasAdminAccess`) → My activities
(active memberships from `getMyProviderActivities`, or an optional-activity
empty state) → optional Add Professional / Add Company → a clearly separate
Claim entry point. Future client modules (saved listings, requests, messages,
appointments, reviews, notifications) are added as new sections once real
backends exist — no placeholder counters or "coming soon" cards are shipped
before then. Beyond the personal sections, `/espace` also offers a Quick access
row linking to the public discovery hubs (professionals, companies, medical
equipment, home care), so a customer account is useful without any Provider
activity.

The authenticated area shares one dashboard shell, `account-workspace-shell.tsx`
(a persistent account sidebar on desktop, an accessible drawer on mobile with
Escape-to-close and close-on-select), wrapping `/espace`, `/espace/compte`, and
`/espace/revendications`. The sidebar navigation model is the pure
`buildAccountNavigation` in `domain/account-navigation.ts` (Personal · Discover ·
My activities · Administration-when-authorized), with `isAccountNavItemActive`
driving `aria-current` against next-intl's locale-stripped pathname. The shell is
navigation only — every route keeps its own server-side authorization. The
component split is `provider-workspace-home.tsx` (shell + overview connector) →
`account-dashboard.tsx` (presentation, prop-driven); presentation flags come from
`deriveAccountDashboard` in `domain/account-activity.ts`. Provider entity
dashboards (`/espace/professionnel/[slug]`, `/espace/entreprise/[slug]`) keep
their own entity-specific navigation.

## Onboarding

`/{locale}/connexion` is authentication only. An already authenticated user
opening it manually goes to `/{locale}/espace`. A fresh login still uses the
existing capability destination; explicit private `returnTo` paths are checked
server-side before navigation. Sign-out keeps its loading overlay and returns
to `/connexion` without a stale private destination.

Account settings live at `/{locale}/espace/compte`, protected by the existing
authentication gate. The form reuses `getCurrentUser` and
`updateMyPreferences`: display name and preferred language are editable, and
the session account email is read-only. Saving confirms in place; the language
selector controls the current page language. No second identity or provider
membership is required. The dashboard and desktop/mobile account menus link
to this one route. It inherits `noindex, nofollow` and has no public sitemap
or hreflang entry.

1. Normal **Créer un compte** registration creates only Convex Auth + an active
   `countryUser`. Zero provider memberships is a valid permanent Authenticated
   Visitor state.
2. Navbar **Ajouter mon activité**
   - Signed out → `/{locale}/connexion?mode=register&returnTo=/{locale}/espace/onboarding`
   - Signed in → `/{locale}/espace/onboarding`
3. `returnTo` is sanitized to internal `/{fr|ar|en}/…` paths. Open redirects are rejected.
4. Onboarding is optional. **Je le ferai plus tard** returns to `/espace` and writes nothing.
5. Onboarding asks which activity to add, then only public name and slug.
6. `createMyProfessionalProfile` / `createMyCompanyProfile` create a `draft` + `unverified` entity and an active `owner` membership atomically.
7. After creation, the user lands on the matching dashboard with a created notice.

Authenticated Visitor is not a stored role. Professional and Company are not
global account roles. Memberships are the source of truth, and one Country User
may own or manage several Professionals and Companies at the same time.

## Capability-aware account landing

`getMyAccountContext` derives four non-sensitive values from active provider
memberships and effective administrative permissions: `hasAdminAccess`,
`hasProfessionalActivities`, `hasCompanyActivities`, and
`providerActivityCount`. None is persisted as an account type.

After a normal login without a valid explicit `returnTo`, an administrator with
zero provider activities opens `/{locale}/espace/admin`. Visitors, provider-only
members, and administrators who also manage a Professional or Company open the
universal `/{locale}/espace` account hub. A valid sanitized localized
`returnTo` always wins; an invalid target uses the same capability-aware safe
fallback. Manually opening `/espace` never triggers an administrator redirect.

The account hub shows an Administration card only when `hasAdminAccess` is
true, followed by the existing provider activities or onboarding state. The
compact authenticated account menu always offers **My workspace**, **Account settings**, and **Sign
out**, and adds **Administration** only for authorized users. These links are
discovery aids: `/espace/admin` and its children retain their server-side
permission checks. Bare `platform_admin` and `country_staff` role labels do not
qualify without an effective administrative permission.

Admin remains responsible for publication, suspension, moderation, and exceptional support. Admin Provider Management at `/{locale}/espace/admin/professionnels` and `/{locale}/espace/admin/entreprises` is gated by `admin.providers.review`. Publication actions still require `professionals.publish` or `companies.publish`.

## Self-creation security

- Browser cannot send `countryUserId`, owner IDs, `profileStatus`, `verificationStatus`, or platform roles.
- Self-creation never grants `platform_owner`, `platform_admin`, `country_admin`, or `country_staff`.
- Owners/managers may submit `draft` → `pending_review` and withdraw back to draft.
- `professionals.publish` / `companies.publish` remain administrator permissions. Entity ownership never publishes or verifies.

## Safe physical locations

Professional members use `createMyProfessionalLocation` (new Location + link). Company members use `createMyCompanyBranch` (new Location + Branch). Members do not receive `geography.manage`, cannot attach an arbitrary existing `locationId`, and cannot patch possibly shared Locations. Address changes use replacement (create new + archive own link/branch).

## Professional ↔ Company affiliations (Step 6)

Provider dashboards contain a separate affiliation area. Professional and
Company owners/managers can request a relationship; the receiving side must
accept before it becomes active. If the same Country User legitimately manages
both entities, the server activates it immediately. A canonical row is retained
through decline, cancellation, end, and explicit re-request.

An active Company affiliation can have zero or several separately confirmed
Branch links. Affiliation never creates a Professional/Company membership,
administrative role, permission, employment claim, or verification state.
External candidate discovery is limited to exact published slugs with an active
owner/manager able to respond; same-account managed drafts are allowed. Public
APIs return only active links between published entities and only active/public
Branches. Public fixture-backed pages are not migrated in this step.

`affiliations.manage` is a delegable support permission granted by default to
`country_admin`; bare platform admin/staff receive no implicit access. No fake
affiliation data is seeded.

## Claim existing listings (Step 7)

An active Country User can find one published Professional or Company by its
exact public slug, submit private supporting information, and follow the Claim
from `/{locale}/espace/revendications`. A listing is claimable only while it has
zero active memberships of any role. Professional Claimants self-attest that
they are the represented person; Company Claimants select owner, manager, or
authorized representative.

`claims.manage` is a delegable administrator permission inherited by
`platform_owner` and `country_admin`. Reviewers can request more information,
reject with a required reason, or explicitly approve. Approval rechecks the
listing and Claimant, creates or reactivates an entity-scoped owner membership,
and supersedes competing open Claims in one Convex mutation. It never changes
publication or verification. If another membership already became active, all
open Claims are superseded without granting ownership.

Claim evidence stays private to the Claimant and authorized reviewers. File
uploads remain deferred on Claims. No fake Claim records are seeded.

## Professional and Company verification (Step 8)

The listing owner can start a private Verification Request from the Professional
or Company dashboard. Request states are `draft`, `pending_review`,
`needs_more_information`, `approved`, `rejected`, and `withdrawn`. Evidence is
stored as Convex Storage IDs, never as public URLs. Downloads go through an
authenticated action that re-checks owner or `admin.verification.review` access
every time.

Approval changes only `verificationStatus` in the same mutation. It does not
publish the listing, create membership, approve a Claim, or create an
Affiliation. `identity_verified` never shows the public “Vérifié” badge;
only `professional_verified` / `company_verified` do. Reviewers use
`/{locale}/espace/admin/verification`. Providers cannot patch verification
themselves. An administrator with `admin.verification.review` may revoke the
current listing status back to `unverified` without changing the historical
approved request. The admin queue shows that current status once per listing.
No fake verification rows are seeded.

## Public directory and SEO (Step 9)

All public Professional and Company surfaces now read from the Morocco Convex
deployment through validator-backed public projections. This includes canonical
profiles, directory hubs, specialty and specialty/city discovery, medical
equipment, home-care service, city pages, and the homepage provider sections.
Only `profileStatus = published` records resolve publicly. Draft, pending,
suspended, and archived records behave as not found on profile routes and never
enter lists or the sitemap.

The browser never receives raw entity documents. Public projections omit
memberships, Country User/Auth identifiers, Claim and Verification Request
records, lifecycle/reviewer fields, private contacts, storage identifiers, and
internal timestamps. A public “Verified” badge is derived only from
`professional_verified` or `company_verified`; `identity_verified` remains
private trust state. Public website contacts are revalidated as credential-free
HTTP(S) URLs at the read boundary, including for legacy records.

Directories use bounded, paginated, index-backed Convex queries. Filters map to
canonical Profession, Specialty, Service, Company Category, Equipment Type,
spoken-language, Physical Location city, and explicit Service Area city
relationships. Physical Location and Service Area remain visibly distinct.
City and service-area filters prefer indexed candidate anchors; remaining
secondary filters refill from bounded candidate batches so pages are not left
sparse. Home-care and city discovery pages paginate professionals and companies
with independent `proCursor` / `companyCursor` params. Search and faceted
query-string URLs are functional but `noindex`; they are never canonical
sitemap landings.

Canonical profile URLs remain `/{locale}/professionnel/{slug}` and
`/{locale}/entreprise/{slug}` in FR, AR, and EN. JSON-LD is built from the same
safe projection and escaped before insertion into a script element. Sitemap
entries come from paginated published records and active catalog relationships:
provider profiles are included directly, while city combinations require real
relationships and the configured minimum count. Empty/thin routes remain
resolvable where useful but stay out of the sitemap and are `noindex`.

Legacy provider fixtures and their old presentation components remain isolated
as design/regression-test artifacts only. No production App Router page imports
them, and they must not be used for runtime identity, verification, contact,
metadata, JSON-LD, or sitemap data. Do not seed fake providers; create QA
listings through legitimate onboarding/admin publication workflows.

For Morocco **development** only, `convex/devQaStep9.ts` can create four
deterministic Step 9 QA listings when
`QA_DEV_MUTATIONS_ENABLED=true` on the development Convex deployment. It never
runs in production seeds and never invents taxonomy/geography.

## Not in Step 9

- CRM
- Step 10 domains such as booking, reviews, messaging, subscriptions, payments,
  inventory, analytics, or a separate search-document pipeline

Do not seed fake providers. Create test listings only through legitimate UI and
administrative workflows.

## Editorial content domain (Step 11.2)

Public Guides, Authors, homepage/city Guide cards, and sitemap Guide entries now
read from the Morocco Convex deployment through explicit published-only DTOs.
Localized FR/AR/EN records publish independently and never fall back. The legacy
`config/editorial.ts` fixture is retained only as deterministic migration input
and for fixture regression tests; it is not imported by public runtime pages.

The internal development migration is:

```bash
pnpm --filter @annuaire-sante/morocco exec convex run editorial/migration:migrateExistingGuides
```

Run it only against the intended Morocco development deployment. It is
idempotent and non-destructive. See `docs/editorial-domain.md` for the model,
invariants, security boundary, and migration map.

## Commands

```bash
pnpm --filter @annuaire-sante/morocco dev
pnpm --filter @annuaire-sante/morocco convex:dev
pnpm --filter @annuaire-sante/morocco lint
pnpm --filter @annuaire-sante/morocco typecheck
pnpm --filter @annuaire-sante/morocco test
pnpm --filter @annuaire-sante/morocco test:backend
pnpm --filter @annuaire-sante/morocco build
```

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

The bootstrap refuses once any internal member exists, including suspended memberships and requires the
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

## Provider CRM status and Pipeline

Professional and Company dashboards link to a private Lead Inbox and Pipeline:

- `/{locale}/espace/professionnel/{slug}/leads`
- `/{locale}/espace/entreprise/{slug}/leads`

Each Inbox has a `?view=pipeline` board and each Lead has a `/{leadId}`
detail route under the same Provider. The six stages are New, Contacted,
Qualified, In Progress, Won, and Lost. Status changes from the Pipeline or
Detail update the same record and appear in all three views. Detail shows the
history of status changes with the actor and time. Inbox and Pipeline filter
by status, search by contact name, and show counts. Counts are exact through
150 per stage and display a lower bound above that. Search terms stay out of the URL.

Active Professional and Company Owners and Managers can manage Leads for
their exact Provider. Company Sales members manage only Leads currently
assigned to their active membership. Lead routes inherit `noindex,
nofollow` and never include contact data in URLs or metadata. The CRM
supports French, Arabic (RTL), and English.

Authorized Lead Detail users can add, edit, and remove private notes.
Each note shows the original
author and the times it was added and last edited.

Lead Detail also lets authorized users schedule, reschedule, and complete
follow-ups. Open follow-ups become overdue after their due date in the Morocco
time zone. Completed follow-ups stay visible in their own list.

Company Owners and Managers can assign, reassign, or unassign Leads from
Lead Detail and filter the Inbox and Pipeline by All Leads, My Leads, or
Unassigned. Active Owners, Managers, and Sales members with active Country
User accounts are eligible as assignees. The Inbox, Pipeline, and Detail
show the current assignee. Assignment changes record the actor, assignees,
and time in Activity History. A member who loses eligibility appears as an
inactive assignee until an Owner or Manager reassigns or clears the Lead.

The Company Team page at `/{locale}/espace/entreprise/{slug}/members`
shows existing memberships to Owners and Managers. Owners can change roles
and suspend or reactivate memberships. The last active Owner is protected.
Owners use **Invite member** to select Manager, Sales, or Staff and send an
invitation through Resend. Pending invitations can be resent or revoked.
Invitees sign in with an email code sent to the invited address and then
accept the invitation. They can use **Sign in with an email code** to return
to that account later.

## Administration Team & Permissions

Open **Team & Permissions** from the Morocco Administration sidebar as a
Platform Owner. Use **Add team member** and enter the teammate’s account
reference from **Account Settings**. Select the administrative roles and
direct permissions, then save. The member view shows effective permissions
from both sources. An account with an active Professional or Company membership
cannot receive grants. Clearing and saving the grants removes Administration
access for that account. Administrative invitation email delivery is deferred.

## Administration Lead Oversight and directory catalogs

- **Lead Oversight** at `/{locale}/espace/admin/leads` requires `admin.leads.review`. It shows enquiry volumes, statuses, conversion, and unattended Leads using a dedicated read-only projection. City refers to the Lead's recorded discovery context. A Lead still marked New after 24 hours is unattended, and conversion compares Won with the total of Won and Lost.
- **Geography** at `/{locale}/espace/admin/geographie` requires `geography.manage`. It manages Regions, Provinces and Prefectures, and Cities.
- **Taxonomies** at `/{locale}/espace/admin/taxonomies` requires `taxonomy.manage`. It manages Professions, Specialties and their compatibility, Company Categories, Service Categories and Services, and Equipment Categories and Equipment Types.

Catalog managers use the same canonical records as the public directories and Provider settings. Edited labels can differ by language. Existing identifiers and Public Slugs stay stable, and availability changes are guarded by usage and relationships. See the [Convex module notes](convex/README.md#admin-lead-oversight-and-directory-catalogs) for access and rollout details.

## Public Lead submission (Step 10.2)

Published Professional and Company profiles carry a **Contact this
professional / company** form (`components/public-profile/lead-contact-form.tsx`)
that calls the public `leads/mutations:submitPublicLead` mutation. Anonymous and
authenticated Visitors both use it; the requester is resolved server-side (never
client-supplied). Required: name, message, and email OR phone. Anti-abuse:
honeypot (`hp_chk`, non-semantic to avoid autofill false positives) + client submission-token idempotency + fixed-window rate limits
(account, sender network and per-target) in dedicated `leadRateLimits` / `leadSubmissionTokens`
tables. The form is accessible (labels, `aria-busy`, `role="alert"`/`status`,
loading/disabled, RTL) and localized EN/FR/AR. Submission returns only a minimal
receipt; it never exposes or grants read access to private Lead data, and Step
10.1 provider-scoped read authorization is unchanged. See `convex/README.md`
for the full contract.

## Leads / Provider CRM foundation (Step 10.1)

`convex/leads` is the Morocco Provider CRM backend: a
private `leads` table (a discriminated union guaranteeing exactly one
Professional **or** Company target), stable status/source validators, an
anonymous-or-authenticated requester model, a preserved contact snapshot,
membership-only authorization helpers (`requireProfessionalLeadAccess` /
`requireCompanyLeadAccess` — active owner/manager of that exact Provider, never
Admin capability, not yet Company sales/staff), safe paginated read queries, and
a narrow private DTO. Lead contact data is private and never crosses the public
boundary. Public submission, the Lead Inbox, and the Pipeline use that foundation.
See `convex/README.md` for the full contract.

## Provider workspace (Step 5.5)

Authenticated users open listing management and the private CRM from the **Provider Workspace**.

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
| `/{locale}/espace/admin/professionnels` | Professional publication queue (`professionals.publish`) |
| `/{locale}/espace/admin/revendications` | Review Claims with `claims.manage`                       |

Public canonical URLs stay `/{locale}/professionnel/{slug}` and `/{locale}/entreprise/{slug}`. Workspace routes are `noindex, nofollow` and are not sitemap or hreflang landings.

Locales: `fr` (LTR), `ar` (RTL), `en` (LTR). Every workspace string exists in all three catalogs.

## Universal account dashboard

`/{locale}/espace` is the single personal dashboard for every authenticated
account without administrative access. It renders the same composition for an
Authenticated Visitor and a Provider member.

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

The account workspace at `/espace` opens the first manageable Professional
or Company activity, or personal settings when the account has no manageable
activities. The account sidebar links to claims, public discovery, and
adding or switching activities.

The account route group shares `account-workspace-shell.tsx` across personal
settings, claims, onboarding, Provider workspaces, and Leads. The shell builds
sidebar navigation from `domain/account-navigation.ts`. Each private query and
mutation enforces its own permissions.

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
membership is required. The desktop and mobile account menus link to this
route. Provider settings use the same page with an activity and settings
section in the URL. The route inherits `noindex, nofollow` and has no public
sitemap or hreflang entry.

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

After sign-in, or when a signed-in user opens the sign-in page, effective
administrative access selects `/{locale}/espace/admin`. Visitors and
provider-only members open the universal `/{locale}/espace` account hub. An
authorized explicit `returnTo` takes precedence.

Effective administrative access and an active Professional or Company
membership are mutually exclusive. `convex/authorization/accountSeparation.ts`
enforces this in both directions: profile creation, member assignment and
reactivation, Company invitations, and Claims reject administrative accounts
(`ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP`), and administrative role, permission,
and ownership grants reject accounts with an active membership
(`PROVIDER_ACCOUNT_CANNOT_BE_ADMIN`).

An administrator uses only `/{locale}/espace/admin`. Their account menus offer
**Administration**, **Account settings** (`/{locale}/espace/admin/compte`), and
**Sign out**. Every other `/espace` route opens Administration, and the navbar
hides **Ajouter mon activité**. Accounts that held both before this rule see no
Provider activities until their administrative access is cleared. Admin routes
enforce access server-side using effective permissions.

Admin remains responsible for publication, suspension, moderation, and exceptional support. Professional publication has a minimal Admin moderation queue at `/{locale}/espace/admin/professionnels` for users with `professionals.publish`. Other admin create/publish mutations remain available as operator capabilities where no UI exists yet.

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

Run `pnpm install --frozen-lockfile` from the repository root. Use the Morocco
development deployment in `apps/morocco/.env.local` for `dev` and `build`.
The test commands use tracked suites and run without Convex credentials.

```bash
pnpm --filter @annuaire-sante/morocco dev
pnpm --filter @annuaire-sante/morocco convex:dev
pnpm --filter @annuaire-sante/morocco lint
pnpm --filter @annuaire-sante/morocco typecheck
pnpm --filter @annuaire-sante/morocco test
pnpm --filter @annuaire-sante/morocco test:backend
pnpm --filter @annuaire-sante/morocco build
```

`typecheck` generates Next.js route declarations and checks both the app and
the Convex source. `test` runs the Node suites. `test:backend` runs the Convex
and UI integration suites in Vitest.

### Vercel deployments

The Morocco Vercel project uses `apps/morocco` as its root. `vercel.json` runs
`scripts/vercel-build.sh`, which deploys Convex with the environment's deploy
key before building, refuses to point a Preview at the production Convex
deployment, and falls back to a frontend-only Preview build against
`NEXT_PUBLIC_CONVEX_URL` when no Preview key is set. Environments, variables,
release steps, smoke check, rollback and monitoring are in
[`docs/release.md`](docs/release.md).

### Step 11 remediation semantics

The fixture importer owns only new aggregates. Existing Category, Author and
Content records (including all children) are preserved on rerun; edits,
archive/noindex, hierarchy and timestamps are never reset. Reviewed taxonomy
and geography seeds are prerequisites. Public Guides use one exact-locale
eligibility policy and native cursor traversal to exhaustion for sitemap/Author
lists. Studio membership **and** `editorial.read` are required; bootstrap cannot
repeat after suspension. Studio CRUD, Media storage, team/invitations and live
publishing remain deferred. See the Editorial domain document for the Step 11
validation commands.

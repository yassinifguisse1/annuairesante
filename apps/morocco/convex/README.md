# Morocco identity and administrative access

This directory owns identity and authorization for the Morocco Country
Application. Convex Auth currently owns credentials, password hashes, sessions,
tokens, and its `users` table. `countryUsers` owns the Morocco application
profile and access status. Anonymous visitors are never provisioned merely by
browsing.

## Supported locales

Morocco publishes three locales from one Country Application:

- `fr` — French, default, LTR
- `ar` — Arabic, RTL
- `en` — English, LTR

`countryUsers.preferredLocale` accepts `fr`, `ar`, or `en`. Existing French and
Arabic preferences stay unchanged; new users still default to French. Locales
never duplicate business records. Public slugs stay stable across locales.

Geography and taxonomy catalogs store `nameFr`, `nameAr`, and optional `nameEn`
on the same record. `nameEn` remains optional until every relevant deployment
has been backfilled, including custom/admin records. Future domains
(Professionals, Companies, and later editorial Country Data) must include
English from creation — for example `bioFr` / `bioAr` / `bioEn` or a complete
`translations.fr|ar|en` object.

To backfill reviewed English:

```sh
pnpm --filter @annuaire-sante/morocco exec convex run geography/seed:seedGeography
pnpm --filter @annuaire-sante/morocco exec convex run taxonomies/seed:seedTaxonomies
```

Run each command twice. The second run should report only skipped records.
Then page through `localizationAudit:auditNameEnPage` per table until
`isDone` is true. Do not make `nameEn` required in the same change.

## Authentication boundary

The current Password provider is a **Morocco-deployment-local** Convex Auth
provider. Its issuer, signing keys, users, and sessions belong to the Morocco
Convex deployment. Separate Country Applications running separate Convex Auth
deployments therefore do not provide one global login or shared SSO. Passwords
or sessions must never be copied between deployments to imitate it.

`countryUsers.authSubject` is the provider-neutral lookup boundary. The current
adapter builds it from the Morocco Convex Auth issuer and stable auth user ID;
it deliberately strips the session-specific suffix from Convex Auth's JWT
subject. `authUserId` remains optional only as a staged migration/adapter field
for the current provider. New provisioning writes `authSubject`, and all new
primary lookups use `by_auth_subject`. No client supplies either identifier for
authorization.

For existing deployments, run the internal
`users/migrations:backfillConvexAuthSubjects` mutation repeatedly until
`hasMore` is false. It migrates indexed batches of 100 and refuses identity
collisions. Keep `authSubject` optional in the schema until every deployed
environment reports no legacy records; a later reviewed migration can then make
it required and remove the transitional `authUserId` adapter field.

When global one-login is implemented, use a shared external OIDC issuer (or a
dedicated global identity/control-plane service) accepted independently by each
Country Application. The adapter in `users/helpers.ts` is then replaced while
the Morocco authorization relationships remain unchanged.

## Next.js wiring

When `NEXT_PUBLIC_CONVEX_URL` is set:

- `app/layout.tsx` provides `ConvexAuthNextjsServerProvider`.
- `components/providers/convex-client-provider.tsx` provides the matching
  `ConvexAuthNextjsProvider`.
- `proxy.ts` runs `convexAuthNextjsMiddleware` and proxies `/api/auth` before
  locale routing.

The server and client providers are a required pair. Omitting the server
provider leaves the Next.js auth context undefined and causes the `useAuth()`
destructuring failure previously observed on `/fr`.

## Morocco authorization model

Authorization is normalized and independent from product/UI categories:

- `roles` — stable role catalog (`by_key`).
- `permissions` — stable permission catalog (`by_key`).
- `rolePermissions` — role bundles (`by_role`, `by_permission`, and compound
  lookup).
- `roleAssignments` — Morocco user-to-role grants (`by_user`, `by_role`, and
  compound lookup).
- `permissionAssignments` — explicit, delegable user grants with the same
  indexed relationship pattern.
- `administrativeInvitations` — Morocco-only worker invitation state, indexed
  by normalized email/status, inviter, and status.
- `invitationPermissions` — bounded normalized invitation grants; permissions
  are never embedded as a growing document array.
- `authorizationAuditEvents` — append-only sensitive authorization events,
  indexed chronologically and by actor/target.

The administrative hierarchy is:

- `platform_owner` — the client-owner projection in Morocco. It receives the
  complete seeded permission catalog and alone may transfer ownership.
- `platform_admin` — no implicit permissions. Every effective permission must
  be explicitly delegated.
- `country_admin` — Morocco-only administrative review permissions. It receives
  no platform-owner permissions.
- `country_staff` — no implicit permissions; narrow permissions may be granted
  explicitly.

The six `platform.*` management permissions are non-delegable. Public grant and
invitation validators accept only the currently delegable Morocco admin
permissions, including `geography.manage`, `taxonomy.manage`,
`professionals.manage`, `professionals.publish`, and
`professionals.members.manage`. Future specialist permissions can be added to
that allowlist without changing the schema.

All protected functions resolve the caller from `ctx.auth`, require an active
`countryUsers` record, and authorize server-side by permission. User IDs,
roles, permissions, or country identifiers supplied at sign-up are never
trusted. Authorization reads are bounded and index-backed.

## Initial Platform Owner Setup

Perform this once, from a trusted operator machine with access to the intended
Morocco Convex deployment:

1. Have the intended client owner sign in through the normal Morocco account
   flow. They remain a Visitor with no administrative permission.
2. Confirm `users/mutations:ensureCurrentUser` has provisioned their active
   `countryUsers` record.
3. In the Morocco Convex dashboard, identify that exact user, verify the account
   with the client, and copy its `authSubject`. Email may help the operator find
   the record, but it is not the authorization key.
4. Bind bootstrap to that subject in the **Convex deployment environment** (not
   `.env.local`, Vercel, or a `NEXT_PUBLIC_*` variable):

   ```sh
   pnpm --filter @annuaire-sante/morocco exec convex env set EXPECTED_INITIAL_OWNER_AUTH_SUBJECT '<exact-auth-subject>' --prod
   ```

   Omit `--prod` only when deliberately configuring a development deployment.

5. Invoke the internal mutation with the same exact subject:

   ```sh
   pnpm --filter @annuaire-sante/morocco exec convex run authorization/admin:bootstrapPlatformOwner '{"authSubject":"<exact-auth-subject>"}' --prod
   ```

6. Verify the resulting `platform_owner` assignment and confirm that
   `/{locale}/espace/admin` opens for the owner (for example `/fr/espace/admin`).
7. Confirm an `ownership.granted` audit event whose source is
   `trusted_bootstrap` and whose target is the intended `countryUsers` record.
8. Remove the one-time expectation after verification:

   ```sh
   pnpm --filter @annuaire-sante/morocco exec convex env remove EXPECTED_INITIAL_OWNER_AUTH_SUBJECT --prod
   ```

   Never use initial bootstrap again. Additional owners use the protected
   owner-to-owner grant flow.

The bootstrap is not a public function. It refuses missing or mismatched
deployment configuration, unknown/inactive users, and every call made after an
active owner exists. It writes the owner assignment and audit event in one
transaction. There is no frontend bootstrap control and no sign-up role input.

After bootstrap, `grantPlatformOwnership` and `revokePlatformOwnership` form the
explicit transfer flow. A current active owner must first grant ownership to an
active successor. Revocation and suspension both count active owners using the
`roleAssignments.by_role` index and reject any operation that would remove the
last active owner.

## Worker delegation

An owner can create a Morocco-only invitation containing a normalized email, a
delegable administrative role, and normalized invitation-permission rows. No
email is sent in this step. Acceptance derives the recipient from the active
authenticated Morocco user and verifies the email before applying grants.
Owners can also grant/revoke delegable roles and permissions directly, suspend
or reactivate workers, and revoke pending invitations. Each sensitive change
writes an audit event in the same transaction.

No mutation accepts a country code. This deployment is already bounded to
Morocco, so an active Morocco profile plus local authorization grants represents
Morocco access.

## Morocco geography

The app-local geography hierarchy is Region → Province / Prefecture → City →
Neighborhood. A City also stores its Region directly for common indexed reads,
and every write verifies that this denormalized relationship agrees with its
Province / Prefecture.

`locations` stores physical addresses only. It validates the complete parent
chain and must never be used to represent delivery or intervention coverage.
Professional and Company service-area relationship tables target an explicit
region, province/prefecture, city, or neighborhood scope. Their Physical
Location links and service areas remain separate and do not live on Geography
catalog records.

Public geography queries expose active records only and use bounded indexed or
paginated reads. Administrative geography mutations require
`geography.manage`. The seeded `platform_owner` and `country_admin` roles have
that permission; `platform_admin` and `country_staff` receive it only through
an explicit grant.

The reviewed seed currently contains the six city hierarchies already
published by the Morocco frontend, with reviewed French, Arabic, and English
labels. English uses Tangier and Fez where those established English forms
differ from French; public slugs remain `tanger` and `fes`. `nameEn` is still
optional in the schema during this backfill stage. The seed is additive and
idempotent: it backfills missing English without overwriting French or Arabic,
preserves record status, never deletes unknown records, and rejects conflicting
existing parent relationships. Run it after the authorization seed:

```sh
pnpm --filter @annuaire-sante/morocco exec convex run geography/seed:seedGeography
```

The seed is not a complete national dataset. Expand it only from a reviewed
source; do not infer neighborhoods, coordinates, administrative codes, or
additional municipalities.

## Core taxonomies

Morocco owns eight canonical reference-data tables: professions, specialties,
profession-specialty relationships, service categories, services, company
categories, equipment categories, and equipment types. They do not contain
Professional or Company records and carry no `countryId` because this Convex
deployment is already Morocco-specific.

A Profession answers what a healthcare professional is; a Specialty answers
the domain in which they specialize. A Service answers what a future provider
can do for a user. Similar labels may therefore exist in different catalogs
without representing the same concept. The normalized `professionSpecialties`
table records only reviewed compatibility between the two canonical catalogs.

Equipment Categories are broad families and Equipment Types are specific kinds
of equipment. Sale, rental, delivery, installation, maintenance, pricing, and
availability belong to `companyEquipment`, never to an Equipment Type.
Professional taxonomy assignments are stored in the Professional
domain relationship tables, not on the taxonomy catalogs.

Every canonical record has one immutable machine `key`, one immutable public
`slug`, reviewed `nameFr` and `nameAr` fields, optional `nameEn` during the
English backfill stage, and an active/inactive/archived status. Normal
administration never hard-deletes or cascades records. Parent catalogs cannot
be archived while active children or relationships remain. Public reads expose
active records only through bounded, indexed, or paginated queries.
Administrative writes require `taxonomy.manage`; the seeded `platform_owner`
and `country_admin` roles receive it, while `platform_admin` and `country_staff`
require an explicit grant.

`getLocalizedName(record, locale)` selects `nameFr`, `nameAr`, or `nameEn`.
English has no implicit French fallback: missing `nameEn` returns null so the
gap can be reported instead of serving mixed-language copy.

Audit coverage with bounded pages:

```sh
pnpm --filter @annuaire-sante/morocco exec convex run localizationAudit:auditNameEnPage '{"table":"cities","paginationOpts":{"numItems":100,"cursor":null}}'
```

The reviewed seed mirrors only concepts already present in the Morocco public
UI and localized fixtures, now including reviewed English labels. Its mapping
report is in `taxonomies/data/MAPPING.md`. It is additive, key-based,
status-preserving, and fails on stable-identity or parent conflicts. Existing
French and Arabic values are not overwritten when English is backfilled. Run it
after the authorization seed:

```sh
pnpm --filter @annuaire-sante/morocco exec convex run taxonomies/seed:seedTaxonomies
```

Taxonomy existence does not imply a public SEO page is indexable. Public
catalogs are read from Convex, while sitemap/indexability requires real
published provider relationships and the Step 9 minimum-count rules.

## Professional domain

A Professional is a real healthcare professional profile. It is not a logged-in
Country User, a Profession taxonomy row, a Specialty, a Service, a Company, an
Author, or a CRM contact. Country User ↔ Professional is N:M through
`professionalMembers`. Unclaimed profiles (zero members) are valid.
`professionalMembers.role = "owner"` is ownership of that profile only, never
`platform_owner`.

### Tables

- `professionals` — slug, display identity, FR/AR/EN headline and bio,
  `profileStatus`, optional `publishedAt`, default `verificationStatus =
unverified`. Convex `_creationTime` is the creation timestamp.
- `professionalMembers` — Country User membership (`owner` | `manager`).
- `professionalProfessions` / `professionalSpecialties` / `professionalServices`
  — canonical taxonomy assignments. Specialties require an active assigned
  Profession and an active `professionSpecialties` row.
- `languages` / `professionalLanguages` — spoken languages, not website locales.
- `professionalLocations` — links to Geography `locations`.
- `professionalServiceAreas` — coverage at region, province/prefecture, city, or
  neighborhood scope, with the full parent hierarchy stored and validated.
- `professionalContactMethods` — `phone` | `whatsapp` | `email` | `website`.

Lifecycle: `draft` → `pending_review` → `published` → `suspended` / `archived`.
Only `published` resolves publicly. `getPublishedProfessionalBySlug` enforces
that in the query. Normal administration never hard-deletes. Archiving a
Professional leaves relationships in place.

Slug is locale-independent, unique via `by_slug` plus mutation checks, and
immutable after creation. Canonical URL remains `/{locale}/professionnel/{slug}`.
Discovery routes under `/professionnels-de-sante` stay separate.

### Authorization

Permission checks, not role-name checks:

- `professionals.manage` — create drafts, edit, taxonomy/language/service-area
  relations, admin location create/link
- `professionals.publish` — publish, suspend, archive
- `professionals.members.manage` — assign/update/archive memberships

`platform_owner` receives the full catalog. `country_admin` receives the three
Professional permissions through the delegable admin list. Bare `platform_admin`
and `country_staff` receive none until explicitly granted. Professional members
may edit permitted profile data for their Professional only. They cannot
publish, verify, manage members, access other Professionals, or become platform
admins. The last active Professional owner cannot be removed or demoted through
the normal member flow.

Physical location create/link of an **existing** Location remains admin-only
so members are not granted `geography.manage` and cannot attach guessed
Location IDs. Authenticated owners and managers may create a **new** Physical
Location through `professionals/selfService:createMyProfessionalLocation`.
Members may manage service areas that reference catalog geography IDs.

Public projections omit memberships, Country User IDs, auth identity, private
contacts, and verification mutation. Public contacts require `isPublic` and
`status = active`. Account email is never copied onto the Professional.

Claims, a duplicated search-document pipeline, Reviews, Booking, CRM, and
payments are outside the Professional domain step. Provider self-service still
cannot write `verificationStatus`.
Verification promotion is a separate Step 8 workflow.

### Spoken languages

Seed only the reviewed languages already present in Morocco fixtures: Arabic,
French, and English.

```sh
pnpm --filter @annuaire-sante/morocco exec convex run professionals/seed:seedLanguages
```

Run twice. The second run should report only skipped records. Do not seed demo
Professional fixtures as production providers. Public Professional routes read
only reviewed, published records through the Step 9 public projection.

Future service-specific coverage, if needed, will use an explicit relationship
table rather than nullable polymorphic fields on `professionalServiceAreas`.

## Company and Branch domain

A Company is a healthcare organization listing, not a Country User, Company
Category, Service, Equipment Type, Branch, Professional, CRM account, or
Verification record. Country User ↔ Company is N:M through `companyMembers`.
An unclaimed Company with zero members and a Company with zero Branches are both
valid. A Company membership role of `owner` is entity-scoped and never grants
`platform_owner` or any platform permission.

### Tables and lifecycle

- `companies` — immutable locale-independent slug, canonical display name,
  optional FR/AR/EN headline and description, profile lifecycle, unverified
  projection, publication timestamp, and update timestamp.
- `companyMembers` — active/archived `owner`, `manager`, `sales`, or `staff`
  membership. Normal operations protect the last active owner once one exists.
- `companyCategoryLinks` — canonical Company Category assignments with at most
  one active primary.
- `companyServices` — active canonical Services offered at Company level.
- `companyEquipment` — canonical Equipment Type plus typed sale, rental,
  delivery, installation, and maintenance flags. At least one flag is required.
- `companyBranches` — optional physical establishments linked to validated
  Geography `locations`; active/inactive/archived, public/private, with at most
  one active primary. Branches have no public slug or standalone route.
- `companyServiceAreas` — explicit validated region, province/prefecture, city,
  or neighborhood coverage. It is independent from every Branch location.
- `companyContactMethods` and `branchContactMethods` — separately scoped phone,
  WhatsApp, email, and safe HTTP(S) website records.

Company lifecycle is `draft` → `pending_review` → `published`, with
`suspended` for temporary removal and `archived` for retained history. Only a
`published` Company resolves through `getPublishedCompanyBySlug`. Archiving
does not cascade or hard-delete relationships. The canonical URL remains
`/{locale}/entreprise/{slug}`; display-name changes never regenerate the slug.

FR, AR, and EN narrative fields coexist on the same Company record. Missing
English content is not replaced with French. A proper business name remains
one canonical `displayName` unless reviewed official localized names are
introduced later.

### Authorization and privacy

Company creation and Branch location linking of an **existing** Location are
administrator-controlled. Authenticated Company owners and managers may create
their own draft Company plus owner membership, and may create a Branch together
with a **new** Physical Location, without receiving `geography.manage`.
Authorization uses `companies.manage`, `companies.publish`, and
`companies.members.manage`, not scattered role-name checks. `country_admin`
receives these delegable permissions; `platform_owner` receives the complete
catalog. Bare `platform_admin` and `country_staff` receive none implicitly.

Active Company owners and managers may edit ordinary Company content,
Categories, Services, Equipment capabilities, Service Areas, Company contacts,
and contacts for existing Branches belonging to that Company. Sales and staff
receive no profile-management authority in this phase. Members cannot publish,
verify, establish memberships, modify Geography catalogs, or act on another
Company. They may submit a draft for review (`draft` → `pending_review`) and
withdraw it. Every Company, Branch, Service Area, and contact mutation verifies
entity ownership server-side to prevent IDOR.

Company and Branch primary contacts are unique per contact type. Website values
accept only HTTP(S) URLs without embedded credentials. Account identity and
Convex Auth email are never copied to a public contact. Public projections
include only active public Company contacts, active/public Branches with active
locations, and active/public Branch contacts. They omit memberships, Country
User IDs, auth subjects, private contacts, internal lifecycle state, and raw
verification state; only `company_verified` projects as `verified: true`.

### Taxonomy, Geography, and performance boundaries

Category, Service, and Equipment writes validate the referenced active
canonical records and reject or safely update duplicate relationships. Service
assignment also validates its active Service Category. Equipment capability is
Company-level in V1 and contains no price, stock, SKU, availability, or Branch
scope. Company Services and Service Areas are separate provider-level facts.

Branches reference `locations`; they do not duplicate address hierarchy.
Physical Location never creates a Service Area. Company Service Areas store
explicit typed hierarchy IDs and reject cross-parent input. Growing admin lists
are paginated, public resolution uses `companies.by_slug`, relationship loads
are bounded and index-backed, and public discovery uses taxonomy, location,
service-area, verification, status, and search indexes. No Redis or duplicated
search-document store is introduced.

### Fixture and future-domain policy

The legacy frontend Company and Professional fixtures contain placeholder
URLs/phones, invented addresses/capabilities, and unsupported verification
claims. They are intentionally not imported into Convex and are retained only
as isolated design/regression-test artifacts. No production App Router route,
homepage section, metadata builder, JSON-LD builder, or sitemap reads them.

Claims, Verification workflows/documents, Branch Services, Branch Equipment,
Search documents, media ownership, reviews,
booking, payments, inventory, and CRM remain separate future domains. A future
reviewed import must be internal, additive, idempotent, relationship-validating,
and must never overwrite administrator content silently.

## Provider workspace (Step 5.5)

Authenticated Morocco users manage listings in a Provider Workspace, not CRM.

Normal signup creates only the Convex Auth user and active `countryUsers`
record, then opens `/{locale}/espace`. An Authenticated Visitor with zero
Professional and zero Company memberships is a valid long-term account state;
it is not represented by a role or account-type field.

- `/{locale}/espace` — activity hub from `getMyProviderActivities` (membership
  union; no `providers` table).
- `/{locale}/espace/onboarding` — choose Professional or Company, then public
  name + slug. Onboarding is optional; “do it later” returns to `/espace` and
  creates no entity, membership, or role.
- `/{locale}/espace/professionnel/{slug}` and
  `/{locale}/espace/entreprise/{slug}` — private management URLs. Public
  canonicals remain `/{locale}/professionnel/{slug}` and
  `/{locale}/entreprise/{slug}`.
- Navbar “Ajouter mon activité”: signed-out users open
  `/connexion?mode=register&returnTo=/{locale}/espace/onboarding`. Signed-in
  users go to onboarding. `returnTo` accepts only internal `/{fr|ar|en}/…`
  paths.
- `createMyProfessionalProfile` / `createMyCompanyProfile` create a `draft` +
  `unverified` record and an active `owner` membership atomically. They never
  accept owner IDs, profileStatus, verificationStatus, or platform roles.
- Owners and managers may submit `draft` → `pending_review` and withdraw back
  to draft. `professionals.publish` / `companies.publish` remain administrator
  permissions. Entity ownership never grants publication or verification.
  Morocco exposes a minimal Professional publication / moderation queue at
  `/{locale}/espace/admin/professionnels` for users with `professionals.publish`
  (pending_review → published via `publishProfessional`). This is not a full
  Professional admin-management suite.
- Safe location operations create a **new** `locations` row. Members still do
  not receive `geography.manage`. Address updates of possibly shared Locations
  stay restricted; members archive their own link or Branch instead of
  patching Geography catalogs.
- Choosing Professional vs Company during onboarding does not set
  `countryUsers.type` or a global role. Professional and Company are activities
  represented only by entity-scoped memberships. One Country User may own or
  manage several Professionals and Companies at once, independently of any
  administrative permission.
- Workspace routes are `noindex, nofollow` and are not sitemap/hreflang
  landings. Public directory pages use only published Convex projections. CRM
  workflows are not implemented here.

### Account context and default authenticated destination

`workspace/queries:getMyAccountContext` is the narrow browser-facing account
projection. It derives provider flags and `providerActivityCount` from the same
bounded active membership reads used by `getMyProviderActivities`. It derives
`hasAdminAccess` by intersecting effective permissions with
`ADMIN_PORTAL_PERMISSION_KEYS`, the same capability set required by the Admin
home. It exposes no role or permission catalog.

The projection is not authorization. Admin routes continue to call their
server-side permission guards. A bare `platform_admin` or `country_staff` role
therefore does not reveal an Admin entry point or allow Admin access, while a
`country_admin`, `platform_owner`, or explicitly delegated worker can qualify
through effective permissions.

The login UI uses one deterministic rule when no valid localized `returnTo`
exists: Admin access plus zero provider activities opens
`/{locale}/espace/admin`; all other combinations open `/{locale}/espace`.
Manual navigation to `/espace` remains valid and renders the Administration
card before the existing provider/onboarding section. No `accountType` or
exclusive Admin mode is stored.

## Professional ↔ Company affiliations (Step 6)

`professionalCompanyAffiliations` is the canonical one-row-per-pair relation.
Its states are `pending_professional`, `pending_company`, `active`, `declined`,
`cancelled`, and `ended`. The receiver alone accepts/declines, the initiator
alone cancels, either legitimate side may end an active relationship, and only
dedicated re-request operations reuse terminal rows. Private actor IDs and
lifecycle timestamps support auditing but never appear in public projections.

`professionalAffiliationBranches` normalizes optional Branch relationships
under an active parent affiliation. It uses the same lifecycle, validates that
the Branch belongs to the affiliation Company, supports multiple Branches, and
never cascades or changes the Company-level relation. Public projection requires
an active link plus an active/public Branch.

Provider authority comes from active owner/manager memberships. A caller with
both-side authority receives immediate activation; external targets must be
published and have an active owner/manager able to respond. Unclaimed targets
are rejected rather than creating unusable requests. `affiliations.manage` is a
delegable administrative override and is seeded for `country_admin`; it does
not grant entity membership.

Dashboard reads are bounded and use entity/status indexes. Candidate lookup is
same-account membership plus exact published slug, not a Search read model.
Public slug queries expose only active relationships between published entities
and omit actors, contacts, memberships, pending/history states, and timestamps.
No affiliation rows are seeded. Notifications, employment/HR, CRM, and a
separate search-document pipeline remain deferred.

## Safe public directory read models and SEO (Step 9)

`publicDirectory/validators.ts` defines the only browser-facing Professional
and Company profile/card contracts. `publicDirectory/present.ts` constructs
them from canonical records and active relationships; it never returns raw
documents. Public reads expose only published identities, locale-specific
narrative without English-to-French fallback, active taxonomy links, active
Physical Locations, explicit Service Areas, safe active/public contacts, and
active affiliations whose counterpart is also published. Private Branches,
contacts, members, Country Users/Auth subjects, Claims, Verification Requests,
storage IDs, reviewer/actor data, lifecycle status, and internal timestamps are
excluded.

The public trust projection is boolean and intentionally narrow:
`professional_verified` and `company_verified` render the public badge;
`identity_verified` and raw `verificationStatus` never cross the boundary.
HTTP(S), E.164, and email contact validation is repeated at presentation time so
unsafe legacy values cannot become `href` or JSON-LD data.

`publicDirectory/queries.ts` provides paginated profile cards, filter read
models, and compact paginated sitemap projections. Growing provider reads use
publication/search/taxonomy/city index anchors and bounded relationship
loads—no table-wide `.collect()` or cross-product generation. When secondary
filters (verified, multi-dimension intersections) drop candidates after an
indexed page, the query rescans a bounded number of candidate batches so public
pages are not left sparse while more matches remain. Equipment capabilities
come only from `companyEquipment`; city filtering keeps Branch/Professional
Physical Location separate from explicit Service Area. Discovery hubs for
home-care and cities paginate professionals and companies independently through
`proCursor` / `companyCursor` search-result params (always `noindex`).

The sitemap consumes those compact projections once, aggregates only observed
active relationships, and emits canonical FR/AR/EN provider pages plus eligible
specialty, service, equipment, and city landings. Search, faceted, cursor,
workspace, admin, draft, pending, suspended, archived, empty, and thin URLs are
excluded. Profile pages remain canonical by locale-independent Public Slug.

## Development-only Step 9 QA listings

`devQaStep9.ts` is a guarded DEVELOPMENT-ONLY helper (same
`QA_DEV_MUTATIONS_ENABLED=true` gate as `devQa.ts`). It idempotently creates
four deterministic listings for public-directory manual QA:

- `dr-qa-public-step-9` (published Professional)
- `dr-qa-draft-step-9` (draft Professional)
- `qa-medical-public-step-9` (published Company)
- `qa-medical-draft-step-9` (draft Company)

It resolves existing active taxonomy/geography by key/slug, creates no
memberships, and never inserts catalog rows. Cleanup deletes only those four
slugs and their owned relationships/locations.

## Claims (Step 7)

`professionalClaims` and `companyClaims` are separate private workflow tables.
Each stores the session-resolved Claimant, target, evidence, lifecycle status,
review data, and timestamps. Open states are `pending_review` and
`needs_more_information`; terminal states are `approved`, `rejected`,
`withdrawn`, and `superseded`. Indexed Claimant/target/status paths keep all
reads bounded. Exact-slug candidate queries expose only the minimum published
listing projection and never expose Claim or membership records publicly.

A listing is claimable only when it is published and has no active membership
of any role. Duplicate open Claims by the same Claimant and target return the
existing Claim. Competing Claimants are allowed, with a hard bounded review set.
Professional submissions require self-attestation; Company submissions require
an owner, manager, or authorized-representative relationship.

Approval requires `claims.manage` and runs atomically. It rechecks target state,
all active memberships, and Claimant activity; creates or reactivates the owner
membership; approves the selected Claim; and supersedes competing open Claims.
It never changes `profileStatus`, `verificationStatus`, or listing content.
Approval writes `updatedAt` on the target Professional or Company only as an
optimistic-concurrency lock so two competing approvals cannot both grant
ownership. If any active membership appeared before review, the mutation
supersedes open Claims without creating ownership.

Claim evidence is visible only to the Claimant and callers with
`claims.manage`. File evidence is intentionally deferred: no upload is accepted
until private storage authorization, retention, and deletion controls exist.
There are no public Claim APIs, public Claim CTAs, email side effects, or seeded
fake Claim rows.

## Verification (Step 8)

`professionalVerificationRequests` / `companyVerificationRequests` and their
evidence tables are private workflow records. Request states are `draft`,
`pending_review`, `needs_more_information`, `approved`, `rejected`, and
`withdrawn`. Only the active entity owner can create, attach evidence, submit,
respond, or withdraw. `admin.verification.review` is required to request more
information, reject, approve, or download as a reviewer. Managers see status
only.

Evidence stores `Id<'_storage'>`, content type, size, and a sanitized file
name. Allowed types are PDF, JPEG, PNG, and WebP, at most 5 MiB and 6 files.
`generateUploadUrl` is issued only for a mutable request owned by the caller.
Downloads never persist or return `getUrl` results. An authenticated action
re-authorizes the caller, reads the blob, and returns bytes for the Next.js
`/api/verification-evidence/:kind/:evidenceId` proxy (`Cache-Control: private,
no-store`). Drafts are hidden from the admin queue. Approval updates the
request and the listing `verificationStatus` in one transaction and never
touches publication, membership, Claims, or Affiliations. It never downgrades
status. `identity_verified` is not a public badge.

Revocation is a separate administrator mutation
(`revokeProfessionalVerification` / `revokeCompanyVerification`). It requires
`admin.verification.review`, a bounded reason, and a current status other than
`unverified`. It writes `verificationStatus = unverified` and a durable
revocation event. It does not patch the approved request, evidence, membership,
Claims, Affiliations, or publication. Admin review shows one current-listing
revoke control per Professional or Company, not a revoke action on every
historical approved request.

Residual storage notes: Convex upload URLs are short-lived capability URLs.
File bytes exist in memory only during an authorized download. There is no
malware scanning in this step. If a future Convex change made `storage.get`
publicly reachable without re-authorization, stop and replace the download
path before accepting new evidence.

Deployment/runbook:

```sh
pnpm --filter @annuaire-sante/morocco convex:dev -- --once
pnpm --filter @annuaire-sante/morocco exec convex codegen
pnpm --filter @annuaire-sante/morocco exec convex run authorization/seed:seedAuthorization
pnpm --filter @annuaire-sante/morocco exec convex run authorization/seed:seedAuthorization
```

The second authorization seed run must report zero inserted and zero updated
catalog/grant records. Manual QA should cover Professional and Company Claims,
duplicate and competing Claimants, information requests and response,
withdrawal/rejection, successful approval, an already-managed approval race,
inactive Claimants, unauthorized review, direct-ID access attempts, and the
French/Arabic/English mobile and desktop layouts.

## Future global control plane (not implemented here)

The eventual platform control plane belongs outside every Country Application.
Its provider-neutral logical contract is:

```ts
type PlatformIdentity = {
  authSubject: string;
  status: "active" | "suspended" | "disabled";
};

type AdminCountryAccess = {
  platformIdentityId: string;
  countryCode: string;
  status: "active" | "revoked";
  grantedByPlatformIdentityId: string;
  grantedAt: number;
  revokedAt?: number;
};
```

That registry may hold global identity references, global administrative roles,
platform permissions, and country access grants. It must not hold provider
profiles, companies, CRM data, verification documents, leads, customers, or
country content. An owner opening Morocco is authorized again by Morocco's
Convex backend; Morocco never queries Senegal or another country's operational
database.

## Operational setup

Run `pnpm --filter @annuaire-sante/morocco convex:dev` against the Morocco
Convex project. Add `JWT_PRIVATE_KEY` and `JWKS` to that deployment and keep
`NEXT_PUBLIC_CONVEX_URL` and `CONVEX_DEPLOYMENT` scoped to Morocco. Run the
internal `authorization/seed:seedAuthorization` mutation after reviewed catalog
changes. The seed is idempotent and additive; it never deletes custom mappings.

Before production launch, connect verified email and password-reset delivery.
Those authentication workflows and a global OIDC/control-plane deployment are
outside this authorization task.

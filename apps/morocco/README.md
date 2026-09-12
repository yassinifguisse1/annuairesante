# Annuaire Santé Morocco

Country Application for Morocco. Isolated Next.js app, Convex deployment, and Country Configuration. Do not import from other country apps.

## Provider workspace (Step 5.5)

Authenticated users manage listings in a **Provider Workspace**, not CRM.

| Route                                   | Purpose                                                  |
| --------------------------------------- | -------------------------------------------------------- |
| `/{locale}/espace`                      | Activity hub (`getMyProviderActivities`)                 |
| `/{locale}/espace/compte`               | Personal account settings and preferences               |
| `/{locale}/espace/onboarding`           | Choose Professional or Company, then name + slug         |
| `/{locale}/espace/revendications`       | Submit and follow private Claims for existing listings   |
| `/{locale}/espace/professionnel/{slug}` | Private Professional dashboard                           |
| `/{locale}/espace/entreprise/{slug}`    | Private Company dashboard                                |
| `/{locale}/espace/admin`                | Platform administration (moderation remains admin-owned) |
| `/{locale}/espace/admin/revendications` | Review Claims with `claims.manage`                       |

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

Admin remains responsible for publication, suspension, moderation, and exceptional support. Existing admin create/publish mutations stay available as operator capabilities and are not the normal UI.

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

## Not in this step

- CRM
- Search/read models
- Migrating public directory fixtures to Convex (provider data is real Convex; public pages still use demo fixtures)

Do not seed fake providers. Create test listings only through the onboarding UI.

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

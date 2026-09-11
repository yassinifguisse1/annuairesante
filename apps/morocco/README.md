# Annuaire Santé Morocco

Country Application for Morocco. Isolated Next.js app, Convex deployment, and Country Configuration. Do not import from other country apps.

## Provider workspace (Step 5.5)

Authenticated users manage listings in a **Provider Workspace**, not CRM.

| Route | Purpose |
| --- | --- |
| `/{locale}/espace` | Activity hub (`getMyProviderActivities`) |
| `/{locale}/espace/onboarding` | Choose Professional or Company, then name + slug |
| `/{locale}/espace/professionnel/{slug}` | Private Professional dashboard |
| `/{locale}/espace/entreprise/{slug}` | Private Company dashboard |
| `/{locale}/espace/admin` | Platform administration (moderation remains admin-owned) |

Public canonical URLs stay `/{locale}/professionnel/{slug}` and `/{locale}/entreprise/{slug}`. Workspace routes are `noindex, nofollow` and are not sitemap or hreflang landings.

Locales: `fr` (LTR), `ar` (RTL), `en` (LTR). Every workspace string exists in all three catalogs.

## Onboarding

1. Normal **Créer un compte** registration creates only Convex Auth + an active
   `countryUser`, then opens `/{locale}/espace`. Zero provider memberships is a
   valid permanent Authenticated Visitor state.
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

Admin remains responsible for publication, suspension, moderation, and exceptional support. Existing admin create/publish mutations stay available as operator capabilities and are not the normal UI.

## Self-creation security

- Browser cannot send `countryUserId`, owner IDs, `profileStatus`, `verificationStatus`, or platform roles.
- Self-creation never grants `platform_owner`, `platform_admin`, `country_admin`, or `country_staff`.
- Owners/managers may submit `draft` → `pending_review` and withdraw back to draft.
- `professionals.publish` / `companies.publish` remain administrator permissions. Entity ownership never publishes or verifies.

## Safe physical locations

Professional members use `createMyProfessionalLocation` (new Location + link). Company members use `createMyCompanyBranch` (new Location + Branch). Members do not receive `geography.manage`, cannot attach an arbitrary existing `locationId`, and cannot patch possibly shared Locations. Address changes use replacement (create new + archive own link/branch).

## Not in this step

- CRM
- Claim of an existing listing
- Verification workflows
- Professional ↔ Company affiliation (Step 6)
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

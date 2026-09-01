# Repository guidance

This repository is the technical foundation for the multi-country Annuaire Santé / Guide Santé Afrique platform.

Before making architectural changes, read `CONTEXT.md` and preserve its terminology.

## Core architecture

Each directory under `apps/` is an independent Country Application.

Each Country Application owns its:

- Next.js application
- country configuration
- branding and copy
- Convex schema and functions
- Convex deployment/database
- environment variables
- Vercel project
- deployment lifecycle

Country isolation is a hard architectural requirement.

## Country boundaries

- Never import application code from one country app into another.
- Never connect one country app to another country's Convex deployment.
- Never read or write another country's Country Data.
- Never create shared cross-country database records.
- Never introduce a global/Africa application or aggregate database unless explicitly requested.
- A deployment failure or change in one Country Application must not require another country to deploy.

Example:

`apps/morocco` → Morocco Vercel project → Morocco Convex deployment

`apps/senegal` → Senegal Vercel project → Senegal Convex deployment

## Dependency direction

Allowed:

`apps/*` → `packages/*`

Not allowed:

`apps/morocco` → `apps/senegal`

`packages/*` → `apps/*`

Shared packages must remain country-neutral.

## Shared code

Put reusable country-neutral capabilities in `packages/`.

Examples:

- UI primitives
- generic utilities
- domain contracts
- localization infrastructure
- SEO helpers
- runtime-neutral backend helpers

Expose shared functionality through explicit package exports/subpaths.

Do not move code into a shared package merely because two countries currently look similar.

If behavior, branding, policy, copy, or lifecycle may differ by country, keep it inside the Country Application.

## Convex

Convex schemas, generated APIs, registered functions, indexes, and deployment configuration remain app-local.

Only pure runtime-neutral helpers may be shared through `packages/backend-core`.

Do not attempt to create one shared Convex backend for multiple countries.

Avoid unbounded reads and table-wide `.collect()` patterns on growing datasets.

Design future high-volume read paths around indexes, search indexes, pagination, or maintained aggregates.

## Country configuration

Country-specific facts must live in typed Country Configuration rather than being scattered as hard-coded checks.

Examples:

- country code
- currency
- phone prefix
- supported languages
- default language
- branding defaults

Avoid logic such as:

`if country === "Morocco"`

when the behavior belongs in Country Configuration.

## Foundation scope

Do not add business features unless a later task explicitly requests them.

This includes:

- provider profiles
- companies
- professionals
- claims
- verification
- leads
- search
- dashboards
- subscriptions
- payments
- pharmacies de garde
- cross-country aggregation

Do not implement future functionality simply because it exists in the product vision.

## Change discipline

Before implementing:

1. Inspect the affected Country Application and relevant shared packages.
2. Decide whether the change is country-specific or country-neutral.
3. Preserve country isolation.
4. Prefer existing shared primitives over duplication.
5. Do not broaden the scope beyond the requested task.

After implementing, run the relevant validation commands and fix introduced errors.

## Commands

- `pnpm dev` — run all country frontends through Turborepo
- `pnpm --filter @annuaire-sante/<country> dev` — run one country frontend
- `pnpm --filter @annuaire-sante/<country> convex:dev` — run that country's Convex development environment
- `pnpm lint`
- `pnpm typecheck`
- `pnpm build`
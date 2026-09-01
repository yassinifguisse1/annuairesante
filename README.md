# Annuaire Santé / Guide Santé Afrique

Production-oriented monorepo foundation for independent country health-directory applications. The repository currently contains only infrastructure, typed configuration, shared primitives, and temporary homepages; it intentionally contains no directory business features.

## Applications

| Workspace                      | Vercel root directory | Convex project                  |
| ------------------------------ | --------------------- | ------------------------------- |
| `@annuaire-sante/morocco`      | `apps/morocco`        | Dedicated Morocco project       |
| `@annuaire-sante/senegal`      | `apps/senegal`        | Dedicated Senegal project       |
| `@annuaire-sante/cote-divoire` | `apps/cote-divoire`   | Dedicated Côte d’Ivoire project |
| `@annuaire-sante/cameroun`     | `apps/cameroun`       | Dedicated Cameroon project      |

Each row is an independent deployment unit. A country app must never reuse another row's Convex URL, deployment name, or deploy key.

## Local setup

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm build
```

Run a single frontend:

```bash
pnpm --filter @annuaire-sante/morocco dev
```

In a second terminal, initialize only that app's Convex development deployment:

```bash
pnpm --filter @annuaire-sante/morocco convex:dev
```

Convex writes the selected development deployment and URL to the app-local `.env.local`. Never copy that file to another country.

## Vercel and Convex

Create one Vercel project per application and select its `apps/<country>` root directory. For production, create one Convex project per country, set that project's production `CONVEX_DEPLOY_KEY` only in the matching Vercel project, and override the Vercel build command with:

```bash
pnpm build:vercel
```

The script follows Convex's Vercel deployment model: it deploys the app-local `convex/` functions and builds only that country frontend against the resulting deployment URL.

Production builds use Next.js's supported Webpack mode. Development keeps the default Turbopack experience; Webpack avoids PostCSS worker port restrictions found in sandboxed CI/build environments.

## Adding a country

1. Copy the structural shell of an existing app into `apps/<country-slug>`; do not copy country content or environment files.
2. Give the package a unique `@annuaire-sante/<country-slug>` name.
3. Define its typed `config/country.ts`, temporary homepage, and `.env.example`.
4. Keep its own `convex/` and `convex.json`, then initialize a new Convex project from that app directory.
5. Create a separate Vercel project rooted at the new app directory and configure only its own secrets.
6. Add the country to the deployment table above and run the workspace verification commands.

The workspace globs already include new `apps/*` packages, so no central country registry is required.

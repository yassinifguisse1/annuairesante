# Isolate country applications and data inside one monorepo

We will keep one independently deployable Next.js application and one dedicated Convex project per country inside a pnpm/Turborepo monorepo. This preserves physical country-data isolation and independent branding and releases, while explicit shared packages prevent reusable UI and pure logic from being copied between applications.

## Consequences

- A frontend deployment, environment change, or Convex schema change can be released for one country without deploying the others.
- Cross-country experiences cannot query a shared database implicitly; any future aggregation must be designed as an explicit integration.
- Shared-package changes can affect multiple applications, so workspace verification must build every consumer before merge.

## Considered options

- One multi-tenant Next.js and Convex application was rejected because it couples deployments and weakens the required physical data boundary.
- Separate repositories were rejected because they make shared-code evolution and atomic platform changes unnecessarily expensive.

# ADR-0006: Release branches and per-country environments

## Status

Proposed

## Context

Morocco was built on `backend` while `main` stayed at the original foundation.
Each Country Application's Vercel project uses `main` as its Production branch,
so `main` was still what Production served. CI only ran on PRs into `backend`.
Morocco Previews read from a developer's personal Convex `dev:` deployment,
one Convex deploy key was shared by Production and Preview, and the build did
not deploy Convex functions, so the frontend and backend of a deployment could
come from different commits.

## Decision

- `main` is the production branch for every Country Application. Merging into
  `main` is the release.
- `backend` is the integration branch. Feature branches merge into `backend`
  through PRs.
- A release is a PR from `backend` into `main`. Country CI runs on PRs into
  and pushes to both branches.
- Hotfixes branch from `main`, merge into `main`, and are merged back into
  `backend`.
- Each Country Application keeps its build command in its own `vercel.json`.
  A Production build deploys that country's Convex functions with a
  Production-scoped deploy key. Previews use a non-production backend of the
  same country and are blocked from targeting that country's production
  deployment.

## Consequences

- Production frontend and Convex functions always come from the same commit.
- A release of `backend` can change several countries at once, since each
  country's Vercel project builds from `main`. Each country's build only
  touches its own Convex deployment, and a failed build in one project leaves
  the others' Production deployments in place.
- Morocco details (deployments, variables, smoke check, rollback) are in
  `apps/morocco/docs/release.md`. Other countries add their own runbook when
  they get a Convex backend.

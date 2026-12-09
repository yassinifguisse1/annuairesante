# Annuaire Santé project status and roadmap

**Updated 9 December 2026 · Morocco is the first launch candidate.** Roadmap steps 1–4 are complete: Country Administration, Provider workflows, Provider CRM, and Admin Lead Oversight are merged into `backend`. The remaining work is **launch readiness**: a tested release pipeline, a launch QA pass, legal pages, and real launch listings. **Editorial Studio and the SEO team's content workflows remain deferred.**

## What is in `backend`

| Area                             | Status                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Morocco public directory         | Published Professional and Company profiles, directories, filtered search, and discovery by Specialty, City, home care Service, and Equipment Type. French, Arabic with RTL, and English. Public data comes only from Morocco Convex; canonical URLs and sitemap rules control indexability.                                                                                  |
| Accounts and sign-in             | Redesigned password and email-code sign-in and registration ([PR #9](https://github.com/yassinifguisse1/annuairesante/pull/9)). Every account has the Account Workspace; administrative accounts use only the Administrative Workspace and cannot hold Provider memberships.                                                                                                  |
| Provider workflows               | Onboarding, listing management (contacts, Physical Locations, Service Areas, Branches), affiliations, claims, and guided verification ([PR #6](https://github.com/yassinifguisse1/annuairesante/pull/6), [#7](https://github.com/yassinifguisse1/annuairesante/pull/7), [#8](https://github.com/yassinifguisse1/annuairesante/pull/8)). Company Team and Company Invitations. |
| Provider CRM                     | Lead Inbox, Pipeline, Lead Detail with status history, private notes, timed follow-ups, activity history, and Company Lead Assignment ([PR #10](https://github.com/yassinifguisse1/annuairesante/pull/10), [#11](https://github.com/yassinifguisse1/annuairesante/pull/11)).                                                                                                  |
| Country Administration           | Overview, Company and Professional management, claims and verification review, activity history, Team & Permissions, Directory Catalog Management (geography and taxonomies), and read-only Admin Lead Oversight ([PR #12](https://github.com/yassinifguisse1/annuairesante/pull/12)).                                                                                        |
| Guides                           | Public Guides and Authors from published, locale-specific Convex data.                                                                                                                                                                                                                                                                                                        |
| Editorial Studio (11.3A)         | Screens built on fixtures; saving, review, publishing, and invitations are deferred.                                                                                                                                                                                                                                                                                          |
| Senegal, Côte d’Ivoire, Cameroon | Country Application shells only (one page and an empty Convex schema each).                                                                                                                                                                                                                                                                                                   |

## Git and deployment state

- **`backend` is the development baseline.** Feature branches open PRs into `backend`; Morocco CI (lint, typecheck, unit, backend, and Playwright tests) runs on those PRs.
- **`main` is still the original foundation** and is far behind `backend`. The last Ready Production build on Vercel used `main`. How `backend` reaches `main` and production is part of the release-pipeline work below.
- **The last Vercel Preview of `backend` failed** during prerendering because `NEXT_PUBLIC_CONVEX_URL` was not effective. Morocco needs its own Convex configuration at build time.

## Validation on 9 December

On `codex/provider-crm` at `1e7ff5e`: Morocco lint and typecheck passed, 170 unit tests passed (`pnpm test`), and 274 Convex backend tests passed (`pnpm test:backend`).

## Remaining work for the Morocco release

1. **Release pipeline.** Confirm the Morocco Vercel project (root `apps/morocco`), separate Preview and Production Convex deployments, and every required variable: `NEXT_PUBLIC_CONVEX_URL`, `CONVEX_DEPLOY_KEY`, `NEXT_PUBLIC_SITE_URL`, analytics, and in Convex `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`. Decide the `backend` → `main` → production path, run CI on it, and document deploy, smoke check, rollback, and monitoring. **Done when:** a green Preview of the current code exists and the runbook is reviewed.
2. **Launch QA.** Test discovery → profile → enquiry → Provider CRM, listing review and publication, Claims and Verification, admin authorization and account separation, FR/AR/EN with RTL, mobile and desktop, canonical/hreflang/sitemap behavior, and private-data boundaries. **Done when:** no blocker findings remain.
3. **Legal pages.** The footer links for legal notice, privacy policy, terms, and cookies are placeholders. Morocco Law 09-08 applies to the personal data collected through Leads and Verification Evidence. **Done when:** reviewed pages are published in FR/AR/EN and the CNDP obligations are settled.
4. **Launch listings.** Agree the launch cities and categories and prepare real published listings in Morocco Convex. **Done when:** each launch landing page has real providers.
5. **Release.** **Done when:** a specific release commit passes the agreed checks and the core workflows work on the production deployment.

## Deferred work

Studio is the later workspace for the SEO and editorial team: team invitations and access management, real content reads and writes, draft saving, review, preview, Media storage, and publishing. Studio invitations still need verified ownership of the invited email address before acceptance. The [topical map](seo/topical-map.md#5-initial-launch-set), new Pillar articles, and broader editorial expansion also remain later work.

Use the Morocco launch as the reference for Senegal, Côte d’Ivoire, and Cameroon. Each Country Application still needs its own data, brand and copy, Convex deployment, Vercel project, and release decision. Booking, payments, subscriptions, and other expansion work can be scoped after the first directory release.

# Morocco release runbook

How the Morocco Country Application reaches Preview and Production, how to
check a release, how to roll back, and what to watch afterwards. The branch
model is recorded in [ADR-0006](../../../docs/adr/0006-release-branches-and-environments.md).

Everything here is Morocco-only. Other Country Applications have their own
Vercel project, Convex deployments and release decisions.

## Environments

| Environment       | Git source                        | Vercel project / target              | Convex deployment                                         | How Convex gets this commit's functions               |
| ----------------- | --------------------------------- | ------------------------------------ | --------------------------------------------------------- | ----------------------------------------------------- |
| Local development | any branch                        | none                                 | each developer's `dev:` deployment (`.env.local`)         | `pnpm --filter @annuaire-sante/morocco convex:dev`    |
| Preview           | every pushed branch except `main` | `annuairesante-morocco` / Preview    | Morocco staging (see [Preview backend](#preview-backend)) | Vercel build, when a Preview-scoped deploy key exists |
| Production        | `main`                            | `annuairesante-morocco` / Production | `prod:decisive-reindeer-562`                              | Vercel build (`convex deploy`), always                |

Vercel project settings: root directory `apps/morocco`, framework Next.js,
"include files outside the root directory" on, Production branch `main`. The
build command lives in [`apps/morocco/vercel.json`](../vercel.json) and runs
[`scripts/vercel-build.sh`](../scripts/vercel-build.sh), so it is versioned with
the code instead of being a dashboard setting.

### What the build script does

| `VERCEL_ENV` | `CONVEX_DEPLOY_KEY`               | Result                                                                                            |
| ------------ | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| production   | `prod:decisive-reindeer-562\|…`   | `convex deploy --cmd "pnpm build"`: functions, then Next.js against that deployment               |
| production   | missing or any other deployment   | **fails**: Production frontend and backend must ship from the same commit                         |
| preview      | any key except the production one | `convex deploy --cmd "pnpm build"` against the key's deployment                                   |
| preview      | the production key                | **fails**: Previews never write to production                                                     |
| preview      | missing                           | frontend-only `pnpm build` against `NEXT_PUBLIC_CONVEX_URL`; fails if that is unset or production |

The log line `vercel-build: VERCEL_ENV=…; Convex target …` names the target in
every build. The key itself is never printed.

### Variables

Vercel (`annuairesante-morocco`), never shared with another country's project:

| Variable                   | Production                                                 | Preview                                                       |
| -------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| `CONVEX_DEPLOY_KEY`        | Production deploy key of `decisive-reindeer-562`           | Staging deploy key (see below); never the production key      |
| `NEXT_PUBLIC_CONVEX_URL`   | not needed (set by `convex deploy`)                        | only for frontend-only branches; a non-production Morocco URL |
| `NEXT_PUBLIC_SITE_URL`     | the reviewed public origin, for example `https://<domain>` | leave unset: falls back to the deployment URL                 |
| `NEXT_PUBLIC_ANALYTICS_ID` | production analytics ID                                    | empty or a separate non-production ID                         |

Not needed in Vercel: `CONVEX_DEPLOYMENT` (local `convex dev` only) and
`AUTH_SECRET` (the app uses Convex Auth, which keeps its keys in Convex).

Convex (set per deployment with `convex env set`, or `--prod` for production):

| Variable                   | Purpose                                                                  | Production                                       | Staging                                            |
| -------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------- |
| `JWT_PRIVATE_KEY`          | Convex Auth token signing                                                | own key pair                                     | own key pair (never reuse prod's)                  |
| `JWKS`                     | public half of the key pair                                              | matches its private key                          | matches its private key                            |
| `SITE_URL`                 | public origin used in sign-in and Company Invitation links               | the production origin                            | the staging Preview origin                         |
| `RESEND_API_KEY`           | every emailed code (sign-up confirmation, password reset, email-code sign-in) and Company/Professional Invitations; **without it nobody can create an account** | production Resend key                            | separate key or the same sender with a test domain |
| `RESEND_FROM_EMAIL`        | sender on a verified Resend domain                                       | for example `Annuaire Santé <no-reply@<domain>>` | as production or a test sender                     |
| `QA_DEV_MUTATIONS_ENABLED` | development QA fixtures                                                  | **never set**                                    | only if QA fixtures are wanted                     |
| `EMAIL_DEV_OUTBOX`         | browser tests only: stores email in a table instead of sending it        | **never set**                                    | **never set**                                      |

`STUDIO_BOOTSTRAP_AUTH_SUBJECT` is set only for the one-time Studio bootstrap
and removed right after (see the [README](../README.md#internal-team-bootstrap-development)).

### Preview backend

Previews need a Morocco backend that is not Production and not a developer's
personal `dev:` deployment (which changes whenever someone runs `convex dev`
and has `SITE_URL=http://localhost:3000`). Use a **`staging`** deployment of
type `prod` inside the Morocco Convex project. It is not the project's default
production deployment, so `convex deploy --prod` and Production builds never
reach it:

```bash
pnpm exec convex deployment create staging --type prod   # done: blessed-setter-224; counts toward the Convex team's deployment quota (40)
```

- Create a deploy key for it (Convex dashboard → `staging` → Settings → Deploy
  keys, or `convex deployment token create`) and put it in Vercel as `CONVEX_DEPLOY_KEY` scoped to
  **Preview** only. Every Preview build then pushes that branch's functions to
  staging. The last Preview build wins, so QA a release on the Preview of the
  release commit, not on an older one.
- Set the Convex variables above on staging once (`--deployment staging`
  instead of `--prod`), with `SITE_URL` set to the `backend` branch Preview
  URL. Seed it like Production
  (below) and keep QA data there.

Convex's own per-branch preview deployments (a "preview" deploy key) also work
with this script, but each branch starts with an empty database and expires
after a few days, so they suit schema experiments more than launch QA.

## Branches

- Feature work: branch from `backend`, open a PR into `backend`. Morocco CI runs
  on the PR; the Preview deploys automatically.
- Release: open a PR from `backend` into `main`. CI runs again on the release
  candidate. Merging deploys Production.
- Hotfix: branch from `main`, PR into `main`, then merge `main` back into
  `backend` the same day.

## One-time Production setup

Do these once, before the first Production deploy of the Convex-backed app.

1. Convex production (`decisive-reindeer-562`), from `apps/morocco` with the
   Convex CLI logged in to the Morocco team:
   ```bash
   npx @convex-dev/auth --prod        # writes JWT_PRIVATE_KEY and JWKS; also edits repo auth files, so run it on a clean checkout
   pnpm exec convex env set --prod SITE_URL "https://www.annuairesante.ma"
   pnpm exec convex env set --prod RESEND_API_KEY                # prompts for the value; never paste it into chat or a file
   pnpm exec convex env set --prod RESEND_FROM_EMAIL "Annuaire Santé <no-reply@annuairesante.ma>"
   pnpm exec convex env list --prod | cut -d= -f1               # names only
   ```
2. Vercel: Production-scoped `CONVEX_DEPLOY_KEY` = production deploy key from
   the Convex dashboard (Settings → Deploy keys → Production). Production
   `NEXT_PUBLIC_SITE_URL` is `https://www.annuairesante.ma`; `annuairesante.ma`
   and `www.annuairesante.ma` are attached to the Vercel project.
3. After the first Production deploy has pushed the schema, seed reference
   data (each mutation inserts only missing rows):
   ```bash
   pnpm exec convex run --prod authorization/seed:seedAuthorization
   pnpm exec convex run --prod geography/seed:seedGeography
   pnpm exec convex run --prod taxonomies/seed:seedTaxonomies
   pnpm exec convex run --prod professionals/seed:seedLanguages
   pnpm exec convex run --prod editorial/migration:migrateExistingGuides
   ```
4. Create the first Platform Owner and, if needed, bootstrap the Studio owner
   as described in the [README](../README.md).

## Deploy

### Preview

1. Push the branch. Vercel builds it; the GitHub check links to the URL.
2. In the build log, confirm `Convex target` is staging (or that the build is
   frontend-only against the expected non-production URL).
3. Run the [smoke check](#smoke-check) against the Preview URL.

### Production

1. Open the release PR `backend` → `main`. Wait for Morocco CI and the Preview
   of the release PR's head to be green.
2. Smoke-check that Preview. Record the release commit SHA in the PR.
3. If the release changes the Convex schema, confirm it is additive (new
   optional fields, new tables or indexes). Removing or tightening fields needs
   a migration first, in an earlier release.
4. Take a Convex backup of production (dashboard → Backups) before any
   release with a schema change or data migration.
5. Merge. Vercel builds `main`: `convex deploy` pushes functions and schema to
   `decisive-reindeer-562`, then Next.js builds against it.
6. Smoke-check Production. Watch errors for 30 minutes (see
   [Monitoring](#monitoring)).

### Post-deploy steps

Run these against Production right after the merge deploy, before the smoke
check. Each command is idempotent, so running it twice is safe. Drop an item
from this list once it has run in Production.

Pending since PR #17 (privacy requests, CSV import, data quality, lead spam)
and the account suspension PR:

1. Register the new permissions (`privacy.requests.manage` and
   `accounts.suspend`) and grant them to Country administrators:

   ```bash
   pnpm exec convex run --prod authorization/seed:seedAuthorization '{}'
   ```

2. Build the data-quality views for listings written before PR #17:

   ```bash
   pnpm exec convex run --prod listingQuality/refresh:backfillListingQuality '{}'
   ```

3. Confirm no account is both administrative and a Provider Member. The result
   must be `{ "conflicts": [], "truncated": false }`; otherwise clear one side
   in Team & Permissions or the listing's members before launch:

   ```bash
   pnpm exec convex run --prod authorization/audit:listAccountSeparationConflicts
   ```

Pending since the provider trust and access PR:

4. Before the deploy, confirm `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are set
   on Production (`pnpm exec convex env list --prod`, names only). Password
   sign-up now sends a confirmation code and is refused without email delivery.
5. Existing password accounts whose email was never confirmed are asked for an
   emailed code at their next password sign-in. Nothing to run; expect support
   questions about it in the first days.
6. Fill in the legal facts in `config/legal.ts` (publisher, address, RC, ICE,
   publication director, contact and data-rights addresses, CNDP filing,
   hosting provider) before launch. Production hides unfilled lines; Preview
   shows an "À compléter" marker.

Pending since the provider communications and Leads PR:

7. Give Leads written before retention a last-activity date, so the daily
   retention sweep can see them. Re-run with the returned `cursor` until the
   result has `"isDone": true`:

   ```bash
   pnpm exec convex run --prod leads/retention:backfillLeadLastActivity '{"cursor":null}'
   ```

8. Confirm `SITE_URL` is the public https origin on Production
   (`pnpm exec convex env list --prod`, names only, then check the value in
   the dashboard). Notification emails link to it and are skipped, with a
   warning in the logs, when it is missing or not https.
   Then copy Company Lead assignees onto open follow-ups, so Sales members
   see their reminders (same cursor loop):

   ```bash
   pnpm exec convex run --prod leads/followUps:backfillFollowUpAssignees '{"cursor":null}'
   ```

9. Expect two new daily crons in the dashboard: "email daily lead follow-up
   digest" (07:00 UTC) and "delete leads past retention" (02:30 UTC). Nothing
   to run. The first retention sweep deletes Leads with no activity in the
   last 24 months.
10. Lead forms now open only on listings with an active owner or manager.
    Unclaimed imported listings show their phone and the claim invitation
    instead; nothing to run.

The provider communications PR adds the `leads.by_contact_email_and_created`
and `leads.by_last_activity` indexes, two `leadFollowUps` indexes, the
`leadFollowUpDigests` table and optional `contactLocale`, `lastActivityAt` and
`assigneeMemberId` fields. All are additive; the two backfills in step 7 fill
the new fields on existing rows.

This PR adds the `countryUsers.by_email` index, the `devEmailOutbox` and
`professionalInvitations` tables, and widens status/verification event
validators. All are additive: no backfill. Account deletion requests follow
[the data deletion runbook](data-deletion-runbook.md).

Account suspension needs no data migration: the new `countryUserStatusEvents`
table starts empty, and the new `countryUsers.by_status_and_updated` index is
built by `convex deploy`. Leads need no backfill.

Pending since the listing photos and opening hours PR:

11. Add the new "No photo or logo" and "No opening hours" data-quality issues
    to existing listings (it rewrites every listing's issues and is safe to
    re-run):

    ```bash
    pnpm exec convex run --prod listingQuality/refresh:backfillListingQuality '{}'
    ```

12. Nothing to set: listing images are served from this deployment's own
    Convex storage, and `next.config.ts` allows exactly the host of
    `NEXT_PUBLIC_CONVEX_URL` (path `/api/storage/**`) for `next/image`. That
    variable already exists on the Vercel project; the build reads it, so a
    Preview pointing at a different Convex deployment allows that one only.
    The existing "sweep unattached verification uploads" cron also deletes
    abandoned or refused photo uploads.

This PR adds optional `profileImage` and `openingHours` fields on
`professionals` and `companies`, optional `openingHours` on
`professionalLocations` and `companyBranches`, the
`by_profile_image_storage` indexes, and the `profileImageUploadGrants` and
`listingMediaEvents` tables. All are additive.

It also consolidates the photo/logo and hours that the public-site redesign
(PR #21) added: its `photoStorageId`/`logoStorageId` fields, their
`by_photo_storage_id`/`by_logo_storage_id` indexes and its own
`openingHours` shape are removed, so each listing table has one
`profileImage` and one `openingHours`. Nothing in production used them, so
no data migration is needed. Consultation fees and the INPE/Ordre and
ICE/RC registration numbers (with `by_inpe`/`by_ice`) are unchanged. The
photo/logo and opening hours are edited in the Practical details section.

## Smoke check

The Vercel deployment URLs are behind Vercel Authentication. Use
`vercel curl`, which uses the project's existing automation bypass:

```bash
D=<deployment-host>.vercel.app
for p in /fr /ar /en /fr/connexion /fr/professionnels-de-sante /fr/entreprises /fr/guides /sitemap.xml /robots.txt; do
  printf '%s ' "$p"; vercel curl "$p" --deployment "$D" --scope team_ZJ9bIiPj2QcEL2Tlxq8KI0pD -- -s -o /dev/null -w '%{http_code}\n'
done
```

Every path should return 200. Then, in a browser:

- Home, one directory listing and one profile in FR, AR (RTL) and EN.
- Search a category and city; open a profile; submit a test enquiry and see it
  in the Provider CRM.
- Create an account (the confirmation code arrives), reset its password, and
  sign in by email code to the same account (needs Resend on that deployment).
- Admin: open `/fr/espace/admin` as a Platform Owner; check listing review.
- `sitemap.xml` and canonical URLs use the expected origin
  (`NEXT_PUBLIC_SITE_URL` in Production, the deployment URL in Preview).

## Rollback

Frontend (Vercel): promote the previous Production deployment. It takes
seconds and does not rebuild.

```bash
vercel rollback <previous-production-deployment-url> --scope team_ZJ9bIiPj2QcEL2Tlxq8KI0pD
```

Or Vercel dashboard → Deployments → previous Production → Instant Rollback.
After an instant rollback Vercel stops auto-promoting new `main` builds until
you promote one again.

Backend (Convex): there is no instant rollback for functions. If the new
functions are the problem, redeploy the previous release commit's functions:

```bash
git switch --detach <previous-release-sha>
CONVEX_DEPLOY_KEY=<production key> pnpm --filter @annuaire-sante/morocco exec convex deploy
```

Do this together with the Vercel rollback so the frontend and functions match.
Because schema changes are additive, the older functions keep working against
the newer schema. If data was damaged, restore the pre-release Convex backup
(dashboard → Backups → Restore); that replaces all production data with the
snapshot, so confirm first.

Then revert the bad merge on `main` with a PR so the next deploy does not
reintroduce it.

## Monitoring

- **Vercel**: project → Logs (runtime and build), Observability for function
  errors and latency. Check after every Production deploy.
- **Convex**: dashboard → Logs for failed queries, mutations and actions;
  Health for function errors and the scheduler. Log streams (Axiom, Datadog,
  webhook) are available on paid plans if alerts are needed.
- **Email**: Resend dashboard → Emails for sign-in and invitation delivery and
  bounces.
- **Analytics**: the provider behind `NEXT_PUBLIC_ANALYTICS_ID`.
- **Uptime**: add an external check on `https://www.annuairesante.ma/fr` and
  `/sitemap.xml`.

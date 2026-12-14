#!/usr/bin/env bash
# Morocco Vercel build. Referenced by apps/morocco/vercel.json.
#
# - With CONVEX_DEPLOY_KEY: push this commit's Convex functions to the
#   deployment the key targets, then build Next.js against it. `convex deploy`
#   sets NEXT_PUBLIC_CONVEX_URL for the build command.
# - Without CONVEX_DEPLOY_KEY (Preview only): frontend-only build against the
#   NEXT_PUBLIC_CONVEX_URL configured for this branch.
#
# Guards: Production must deploy Convex with a production key. A Preview build
# must never target the Morocco production Convex deployment.
#
# The key is never printed. Only the target before "|" (for example
# "prod:<deployment>") is logged; it identifies the deployment, not the secret.
set -euo pipefail

MOROCCO_PRODUCTION_CONVEX_DEPLOYMENT="decisive-reindeer-562"

vercel_env="${VERCEL_ENV:-development}"
deploy_key="${CONVEX_DEPLOY_KEY:-}"

fail() {
  echo "vercel-build: $*" >&2
  exit 1
}

if [[ -n "$deploy_key" ]]; then
  target="${deploy_key%%|*}"
  echo "vercel-build: VERCEL_ENV=${vercel_env}; Convex target ${target}"

  if [[ "$vercel_env" == "production" && "$target" != "prod:${MOROCCO_PRODUCTION_CONVEX_DEPLOYMENT}" ]]; then
    fail "Production must use the Morocco production deploy key (prod:${MOROCCO_PRODUCTION_CONVEX_DEPLOYMENT})."
  fi

  if [[ "$vercel_env" != "production" && "$target" == "prod:${MOROCCO_PRODUCTION_CONVEX_DEPLOYMENT}" ]]; then
    fail "A ${vercel_env} build must not deploy to the Morocco production Convex deployment. Scope the production key to Production only."
  fi

  if [[ "$target" == preview:*:* ]]; then
    exec pnpm exec convex deploy --preview-run "catalogs/sync:syncReviewedCatalogs" --cmd "pnpm build"
  fi

  if [[ "$vercel_env" == "production" ]]; then
    pnpm exec convex deploy -y
  else
    # The Morocco staging deployment is a Convex "prod"-type deployment, so
    # convex deploy's own non-production-build check would reject it. The guard
    # above already ensures this key is not the production deployment's.
    pnpm exec convex deploy -y --check-build-environment disable
  fi

  echo "vercel-build: syncing reviewed Morocco catalogs (non-destructive)"
  pnpm exec convex run catalogs/sync:syncReviewedCatalogs '{}'

  # Match `convex deploy --cmd` by pointing Next.js at the deployed instance.
  deployment_name="${target#*:}"
  if [[ "$deployment_name" != *:* && -n "$deployment_name" ]]; then
    export NEXT_PUBLIC_CONVEX_URL="https://${deployment_name}.convex.cloud"
  fi
  exec pnpm build
fi

if [[ "$vercel_env" == "production" ]]; then
  fail "Production needs CONVEX_DEPLOY_KEY so the frontend and Convex functions ship from the same commit."
fi

if [[ -z "${NEXT_PUBLIC_CONVEX_URL:-}" ]]; then
  fail "Set NEXT_PUBLIC_CONVEX_URL for this Preview branch, or a Preview-scoped CONVEX_DEPLOY_KEY. Prerendering needs a Morocco Convex deployment."
fi

convex_host="${NEXT_PUBLIC_CONVEX_URL#*://}"
convex_host="${convex_host%%/*}"
if [[ "$convex_host" == "${MOROCCO_PRODUCTION_CONVEX_DEPLOYMENT}."* ]]; then
  fail "A ${vercel_env} build must not read from the Morocco production Convex deployment."
fi

echo "vercel-build: VERCEL_ENV=${vercel_env}; frontend-only build against ${convex_host} (Convex functions are not deployed by this build)"
exec pnpm build

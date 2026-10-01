# ADR-0004: Admin Provider Management uses inventory read, not membership

## Status

Accepted

## Context

The Morocco Administrative Workspace can show aggregate Professional and Company
totals, but Platform Owners could not inspect who those Providers are without
entering a Provider workspace. A dedicated publication queue existed for
Professionals only. Company inventory was missing.

A new `admin.providers.read` permission was considered. The catalog already has
the delegable `admin.providers.review` capability, seeded for `platform_owner`
and `country_admin`.

## Decision

- Authorize Admin Provider inventory and detail with existing
  `admin.providers.review`.
- Keep `professionals.publish` and `companies.publish` as separate moderation
  capabilities.
- Project allowlisted Admin DTOs instead of public directory DTOs or Provider
  workspace DTOs.
- Paginate with indexes (and the existing display-name search indexes). Physical
  city is shown as a summary, not used as a list filter, because Professionals
  and Companies do not store city on the listing document.

## Consequences

- Inventory readers can inspect listings without CRM, membership, Claims, or
  Verification evidence access.
- Publish-only Administrators still reach the existing Professional publication
  queue.
- City AND filters remain out of this inventory until a denormalized city key
  exists.

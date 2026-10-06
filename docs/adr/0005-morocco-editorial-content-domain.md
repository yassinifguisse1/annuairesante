# ADR-0005: Morocco Guides use a normalized localized editorial domain

## Status

Accepted

## Context

Morocco Guide pages were generated from TypeScript fixtures. Step 11.1 locked a
single stable Guide route, one Public Guide Article entity with
Pillar/Cluster/Standalone roles, independent locale publication, typed links to
directory entities, and strict separation between educational and transactional
intent. The existing safe block renderer, URLs, SEO behavior, and public UI had
to remain stable.

## Decision

- Store stable structural identity in `editorialContents` and localized copy,
  lifecycle, dates, and search visibility in `editorialContentLocales`.
- Keep one stable Public Slug across locales; never fall back to another locale.
- Represent Pillar/Cluster hierarchy as a validated self-reference on the one
  content entity. Do not create separate Pillar or Cluster tables/routes.
- Retain structured body blocks and reject executable or arbitrary HTML.
- Keep Categories as organizational taxonomy, distinct from SEO Pillars.
- Normalize Authors, localized profiles, Contributors, Sources, typed directory
  relations, transactional destinations, and related-content edges.
- Expose published content through allowlisted, locale-aware public DTOs and
  keep all Step 11.2 writes internal.
- Run one deterministic, non-destructive insertion-only migration from legacy
  fixtures, then use Convex as the public runtime source. Ownership ends at
  aggregate creation: reruns skip existing aggregates and preserve edits,
  intentional child deletions, lifecycle, visibility, hierarchy, and timestamps.
- Migrate existing Guides as Standalone until real approved Pillar entities
  exist; do not fabricate Pillars merely to satisfy a proposed mapping.

## Consequences

Guide and Author URLs, metadata/JSON-LD builders, breadcrumbs, hreflang rules,
and presentation components remain stable while the data source becomes
durable. FR and AR may publish independently, missing EN stays unavailable,
and published noindex content may resolve without entering the sitemap.

Future CMS work can enforce richer publication gates without a schema redesign.
Future discovery pages can query related Guides through bounded indexed reverse
lookups. Category filters remain compatibility organization, not new indexable
SEO pages.


Step 11 remediation uses one public resolvability policy and native bounded
cursor traversal. Guide/Author detail HTTP alternates are suppressed because
static locale middleware cannot know independent publication. Metadata
`x-default` selects eligible FR, otherwise the first eligible FR/AR/EN version.
Organization authors generate Organization JSON-LD. Studio remains a fixture UI
with read capability authorization; live writes/storage/team/workflow remain
deferred.

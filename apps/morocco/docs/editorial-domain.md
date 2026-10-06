# Morocco editorial content domain (Step 11.2)

This document describes the Morocco-only Convex editorial foundation. The
locked information architecture remains in `docs/seo/step-11-information-architecture.md`
and `docs/seo/topical-map.md`.

## Model

`editorialContents` is the stable, language-neutral Guide identity. It owns one
stable Public Slug, the `pillar | cluster | standalone` role, optional primary
Pillar, category, featured flag, and system timestamps. Localized title, body,
metadata, lifecycle, and indexability never live on this record.

`editorialContentLocales` contains one `fr`, `ar`, or `en` version per Content.
Each version independently moves through `draft | in_review | published |
archived` and independently selects `index | noindex`. A published noindex
version may resolve publicly but does not enter the sitemap read. Missing or
unpublished locale records return null; there is no cross-locale fallback.

The body retains the existing validated block union: heading, paragraph, list,
callout, quote, and table. Database content cannot execute JSX, MDX, Markdown,
or arbitrary HTML. Internal write helpers also bound block count and summary
field sizes.

## Structure and relationships

- A Pillar has no primary Pillar.
- A Cluster has exactly one primary Pillar whose stored role is `pillar`.
- A Standalone Guide has no primary Pillar.
- Self-parenting and Cluster-to-Cluster parentage are rejected.

The initial migrated Guides remain `standalone`: the approved Phase 1 Pillar
articles do not exist yet, and the migration does not fabricate them. Step 11.3
may promote a Guide and set a real parent atomically after those entities exist.

`editorialEntityRelations` stores a typed directory ID plus a deterministic
`targetType:slug` reverse key. Supported targets are Profession, Specialty,
Service Category, Service, Company Category, Equipment Category, Equipment
Type, Region, Province/Prefecture, and City. `primary | related` communicates
minimal intent. Internal writes normalize the ID against the expected table,
load the target, derive the key server-side, reject duplicates, and reject a
second primary relation using the indexed Content/relation-type lookup.
Changing the primary is not exposed as a new API in this milestone.

`editorialDiscoveryLinks` stores typed route destinations rather than localized
URL strings. The current compatibility DTO projects only destinations supported
by the existing Guide CTA renderer; the normalized model can also retain hub
targets for later UI work. `editorialRelatedContents` stores ordered, explicit
Guide-to-Guide edges. All forward and reverse reads are indexed and bounded.

## Categories, authors, contributors, and sources

Editorial Categories remain a lightweight localized organization/filter
taxonomy. They are not SEO Pillars and do not create category landing pages.

Authors have stable public identity and localized profile copy, independent of
Country User authentication. A truthful explicit Professional/Company link is
optional. The migration deliberately does not preserve the fixture's synthetic
Professional ID or `verifiedAuthorStatus`; no database listing match supports
those claims. Contributors attach an Author to a localized version as `author`
or optional `reviewer`. Workflow approval never creates a reviewer and public
DTOs never imply medical review when the relationship is absent.

Sources belong to one localized version. They contain title, publisher, an
HTTP(S)-only URL, optional publication date, optional accessed date, and order.
Dangerous `javascript:`, `data:`, and `file:` schemes are rejected.

## Public reads and security

Public query handlers return explicit allowlisted DTOs. They expose stable
slugs, published localized copy, safe blocks, public author/category data,
sources, SEO metadata, dates, indexability, and supported CTA targets. They do
not return Convex IDs, Country Users, auth subjects, private author profiles,
draft workflow data, internal timestamps, or moderation data.

The public adapter in `lib/editorial.ts` is server-only and powers the Guide
hub, Guide detail, Author page, homepage Guide cards, city Guide card, and
sitemap. The old fixture file is now migration input and regression-test data,
not a runtime public source. All mutations are `internalMutation`; Step 11.2
adds no browser CMS write API and no editorial permissions.

All Guide public reads share `resolvePublicGuide`: published exact locale,
valid role/parent structure, active localized Category, and public Author with
an exact localized profile. Invalid optional destinations are omitted; they do
not break the Guide. Draft, in-review, and archived versions never resolve.
Published noindex versions resolve and keep locale alternates but stay out of
the sitemap. Author pages require at least one resolvable Guide and are noindex
when all their Guides are noindex.

List reads use native database cursors over the descending locale/publication
index. The server adapter follows empty filtered candidate pages until enough
eligible results or exhaustion. Sitemap and Author lists traverse all pages;
there is no 50/256 corpus ceiling. Author ordering is applied by the database
before eligibility and page selection. Related edges preserve curated ordering;
entity reverse reads paginate `by_target_key`. Featured selection traverses
eligible pages instead of searching an arbitrary first batch. Exact hub counts
use a separate slim projection with complete bounded traversal. This still costs
reads proportional to the corpus; maintained counts and narrower indexed list
models are deferred until justified. No aggregate component is introduced.

Each query performs one database pagination call and passes native options
through. Adapters request at most 50 candidates with row/byte read limits.
Public hub cursors carry one opaque database position and a page ordinal,
not numeric offsets. Backward navigation is reconstructed during the complete
count traversal, so cursor URLs do not grow with navigation history. Slug reads use `by_slug`, localized reads use
`by_content_and_locale`. No production editorial query uses unbounded
`.collect()`.

Publication-dependent Guide and Author detail routes suppress generic next-intl
HTTP Link alternates. Metadata uses the eligible locale set. `x-default` uses FR
when available, otherwise the first eligible locale in FR/AR/EN order; it is
omitted if none exists. Canonicals remain self-localized. The sitemap emits only
eligible canonical URLs, with no fabricated alternate URLs.

Author `person`/`organization` survives the DTO and generates Person/Organization
JSON-LD respectively. Optional linked Providers use the actual published,
validated Provider slug. Discovery DTOs require active taxonomy (including
Service/Equipment parent categories) and active City, or a published Provider.
City-specific Service/Specialty kinds retain the city segment through routing;
only safe public slugs cross the boundary.

## Migration

`editorial/migration:migrateExistingGuides` is an internal deterministic
migration. It preserves six stable slugs, 12 existing FR/AR localized records,
published/draft behavior, categories, authors, related Guides, images, metadata,
blocks, and supported discovery CTAs. It creates no EN content and performs no
deletion.

The known `infirmier` error is corrected: the Guide relates to Service
`infirmier-a-domicile` and Profession `infirmier`, not Specialty `infirmier`.
The draft rehabilitation Guide gains the typed Service relation
`reeducation-a-domicile`.

Ownership ends when an aggregate is first inserted. Existing Category, Author,
or Content records identified by stable slug are skipped in their entirety,
including their localized records and relationships. Reruns never reconcile
fixture changes, restore deleted children, overwrite CMS edits, reset lifecycle
or visibility, or rewrite historical timestamps. Role and primary Pillar remain
together. Unchanged reruns create/update zero rows; edited reruns also preserve
all existing documents. A pre-existing partial aggregate requires a separately
reviewed repair. This conservative policy also preserves stable-slug collisions.
The complete first import runs in one transaction; any missing prerequisite
rolls it back rather than retaining a partial import.

Prerequisites: reviewed Morocco `taxonomies/seed:seedTaxonomies` and
`geography/seed:seedGeography` data, including the mapped Service/Profession/
Equipment and Casablanca City targets. Run only against the intended development
deployment. This remediation ran the importer only inside `convex-test`, never
against a deployed database.

| Stable slug | Locales | State | Role | Primary relation | Author | Visibility |
| --- | --- | --- | --- | --- | --- | --- |
| `comment-choisir-lit-medicalise` | FR, AR | published | standalone | Equipment Type `lit-medicalise` | Équipe Annuaire Santé | index |
| `comment-choisir-professionnel-sante-domicile` | FR, AR | published | standalone | Service `infirmier-a-domicile`; related Profession `infirmier` | Dr. Salma Bennani | index |
| `location-ou-achat-fauteuil-roulant` | FR, AR | published | standalone | Equipment Type `fauteuil-roulant` | Équipe Annuaire Santé | index |
| `bien-choisir-fournisseur-oxygene-domicile` | FR, AR | published | standalone | Equipment Type `concentrateur-oxygene` | Équipe Annuaire Santé | index |
| `preparer-retour-domicile-apres-hospitalisation` | FR, AR | published | standalone | Service `accompagnement-post-operatoire` | Dr. Salma Bennani | index |
| `preparer-seance-reeducation-domicile` | FR, AR | draft | standalone | Service `reeducation-a-domicile` | Équipe Annuaire Santé | index when later published |

All actions migrate in place to the same canonical route. There are no EN
records, no new article copy, no redirects, and no destructive cleanup.


## Implemented now: Step 11.3A

Studio is a fixture UI foundation behind active Country User + active internal
membership + `editorial.read`. Admin, Provider and Platform Owner authority do
not substitute for membership. Missing-read members leave the server route for
the localized public home; client revocation removes the fixture screen.
Bootstrap refuses once any internal membership exists, including suspended rows.

Inventory uses one pager for cards and table. Desktop resize closes the mobile
drawer and releases inert, scrolling and focus. Missing Category translations
show an explicit localized missing state. Arabic content fields/previews use
content direction while technical identifiers remain LTR and Select uses UI
direction. Readiness checks describe local fixture completeness only.

## Deferred

Real Studio CMS read/write API, revision/workflow history, live publishing UI,
Media backend/storage, invitations, team management, verified delivery, and richer
publication gates are future work. Fixture UI actions do not persist or publish.
Read-only members can explore local editor fields; real write authorization must
be enforced when the later API is introduced. Presentation examples may include
hypothetical states and planning Pillars; they are not a database snapshot and
are never public runtime content.


Author sitemap traversal uses the public-Author index and the Author contribution
index, then applies the shared Guide policy. It includes eligible co-authors
without deriving their identity from the first Author displayed on a Guide.

## Reproducible milestone validation

The milestone candidate includes `vitest.config.mts`,
`convex/step11.test-harness.ts` and explicit Editorial, Studio, server guard,
public SEO, Studio presentation, and navbar regression suites. The harness loads
only Step 11 and existing seed/auth dependencies; it has no aggregate/Admin
analytics/CRM imports. Its multi-dot filename keeps it out of Convex function
bundling. No ignored generic harness is required.

```sh
pnpm --filter @annuaire-sante/morocco test:backend
pnpm --filter @annuaire-sante/morocco exec node --experimental-strip-types --test routing/routes.test.ts i18n/locales.test.ts i18n/format.test.ts seo/hreflang.test.ts config/editorial.test.ts config/city-directory.test.ts
pnpm --filter @annuaire-sante/morocco lint
pnpm --filter @annuaire-sante/morocco typecheck
pnpm --filter @annuaire-sante/morocco convex:codegen
pnpm --filter @annuaire-sante/morocco build
```

Old ignored local tests are outside this milestone. Do not restore excluded
Admin/CRM infrastructure or weaken production tsconfig to satisfy them. The
legacy default Node test script also names ignored files absent from the base
Git tree. In the clean-source validation, it runs the 58 tracked tests and passes;
the current checkout additionally runs old ignored tests that fail on excluded
Admin/CRM contracts. The explicit commands above reproduce the Step 11 checks.
Build and remote codegen require the Country Application's development
configuration; it remains app-local and is not part of the source copy.

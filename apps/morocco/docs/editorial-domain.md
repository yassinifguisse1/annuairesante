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
load the target, derive the key server-side, and reject duplicates.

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

List reads cap the candidate corpus, reverse reads use `by_target_key`, slug
reads use `by_slug`, and localized reads use `by_content_and_locale`. No
production editorial query uses an unbounded `.collect()`.

## Migration

`editorial/migration:migrateExistingGuides` is an internal deterministic
migration. It preserves six stable slugs, 12 existing FR/AR localized records,
published/draft behavior, categories, authors, related Guides, images, metadata,
blocks, and supported discovery CTAs. It creates no EN content and performs no
deletion.

The known `infirmier` error is corrected: the Guide relates to Service
`infirmier-a-domicile` and Profession `infirmier`, not Specialty `infirmier`.
The draft rehabilitation Guide gains the typed Service relation
`reeducation-a-domicile`. Repeated execution creates and updates zero rows when
the migration state already matches.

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

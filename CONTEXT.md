# Annuaire Santé Platform

This glossary fixes the language used for the platform's country boundaries before business domains are introduced.

## Language

**Country Application**:
The independently branded and operated guide for one country. It has its own data and release lifecycle while sharing country-neutral capabilities with the platform.
_Avoid_: Tenant, locale, regional skin

**Country Configuration**:
The typed facts and presentation defaults that identify one Country Application.
_Avoid_: Country flags, country switches

**Country Data**:
All information owned by one Country Application and physically isolated from every other Country Application.
_Avoid_: Shared country records, cross-country tenant data

**Shared Package**:
A country-neutral capability that can be consumed by any Country Application without inheriting another country's content or lifecycle.
_Avoid_: Common app, base country app

**Platform**:
The monorepo and shared capabilities that support all Country Applications; it is not an application or an aggregate database.
_Avoid_: Africa app, global tenant

**Public Slug**:
The stable, human-readable identifier used in a published URL for one entity inside one Country Application. It does not change when the display name changes.
_Avoid_: ID in the path, regenerated slug, query-string identifier

**Indexability Status**:
Whether a resolvable public page may be treated as a canonical landing page for search engines.
_Avoid_: Automatically indexed combination, thin doorway page

**Canonical URL**:
The single preferred public URL for one entity or one search intent inside a Country Application.
_Avoid_: Filtered URL, search-result URL, city-scoped profile URL

**Search Result URL**:
A functional filtered or query URL that helps visitors search. It is not a canonical landing page.
_Avoid_: SEO landing page, indexable filter combination

**Static UI copy**:
User-facing chrome owned by a Country Application and stored in next-intl message files (`navigation`, `hero`, `seo`, and other UI namespaces).
_Avoid_: Putting company names, professional bios, or Convex-managed fields into message files

**Localized Country Data**:
Dynamic records that later live in that Country Application’s Convex deployment, with per-locale fields such as `translations.fr` and `translations.ar`.
_Avoid_: A shared cross-country translation table

**Professional Profile**:
The public page for one health professional inside a Country Application. Its Canonical URL is `/{locale}/professionnel/{slug}` and does not include city or specialty.
_Avoid_: City-scoped profile URL, specialty-prefixed profile URL

**Company Profile**:
The public page for one health company inside a Country Application. Its Canonical URL is `/{locale}/entreprise/{slug}` and does not include city or category.
_Avoid_: City-scoped company URL, category-prefixed profile URL

**Medical Equipment Page**:
A public discovery page for one equipment type, optionally combined with a city, that lists companies offering that equipment. It is not an ecommerce product page.
_Avoid_: Product SKU page, checkout category, automatically indexed product × city combination

**Home Care Service Page**:
A public discovery page for one home-delivered health or support service, optionally combined with a city, that lists mixed Professional and Company providers. It is not a specialty page and it is not a booking page.
_Avoid_: Occupation directory, appointment booking, automatically indexed service × city combination

**City Hub Page**:
A public discovery page for one city inside a Country Application. Its Canonical URL is `/{locale}/villes/{citySlug}`. It links to existing specialty, equipment, and home-care city pages and must not replace those intents or invent nested city URLs. A resolvable city route is not automatically indexable.
_Avoid_: Nested city specialty URL, city product URL, automatically indexed thin city page

**Verification Status**:
The public trust state of a profile: `unverified`, `identity_verified`, and a type-specific verified state (`professional_verified` or `company_verified`). Only that type-specific verified state may show a public “Vérifié” badge.
_Avoid_: Premium equals verified, sponsored equals verified, public verification documents

**Public Guide Article**:
A published, localized editorial resource owned by one Country Application. Its Canonical URL is `/{locale}/guides/{slug}` and its Public Slug remains stable when the title changes. Only published articles are publicly resolvable.
_Avoid_: Category-prefixed article URL, automatically translated article, unpublished public preview

**Public Author Profile**:
The editorial identity credited on published guide articles inside one Country Application. Its Canonical URL is `/{locale}/auteurs/{slug}`. It may explicitly reference a Professional Profile or Company Profile, but it remains a separate entity and route.
_Avoid_: Merged professional/author profile, inferred qualification, empty indexable author page

# Step 11.1 — Morocco SEO information architecture

Status: **architecture locked for review**
Scope: Morocco Country Application only
Implementation: **none in this step**
Companion: [Topical map](./topical-map.md)

## 1. Purpose and boundaries

Step 11 makes editorial content an acquisition and orientation layer, not a detached blog:

```text
Google / AI search
  -> localized educational content
  -> canonical taxonomy and discovery landing
  -> published Professional or Company profile
  -> public Lead form
  -> private Provider CRM
```

An editorial page succeeds when it answers one informational or commercial-investigation intent and gives the reader a truthful next step into an existing discovery route. It must not replace a transactional landing, pretend to offer booking, diagnose a condition, or create a route merely because two entities can be combined.

This document designs the target architecture only. It does not authorize Convex tables, CMS screens, routes, templates, sitemap code, JSON-LD code, or generated copy.

### Terminology decision

`Public Guide Article` remains the domain entity defined in `CONTEXT.md`. **Pillar**, **Cluster**, and **Standalone guide** are editorial roles of that entity, not separate databases or unrelated content products.

- **Pillar**: a broad, evergreen, authoritative guide that organizes one topic, links to its clusters, and connects the topic to canonical discovery pages.
- **Cluster**: a narrower guide with one primary question or decision, exactly one primary Pillar, and at least one relevant next step.
- **Standalone guide**: an exceptional useful guide that does not yet justify a Pillar relationship. It is not an excuse for orphan content.

The minimum future content model therefore needs one guide/article type with an explicit role, not three nearly identical content types.

## 2. Evidence and constraints audited

The audit covered `AGENTS.md`, `CONTEXT.md`, the Morocco and Convex READMEs, the App Router tree, route builders, metadata and JSON-LD builders, robots and sitemap code, the public read models, the reviewed geography and taxonomy seeds, editorial fixtures, and FR/AR/EN routing.

Architecture constraints:

- Morocco owns all editorial Country Data, lifecycle, deployment, and publication decisions. No cross-country content database is introduced.
- Public Slugs are stable across FR, AR, and EN. Locale is expressed by the mandatory leading path segment.
- FR, AR, and EN are independent publication experiences. UI translation availability does not imply editorial translation availability.
- Existing directory and discovery URLs own transactional intent.
- Only published Providers and approved public projections may appear in discovery, metadata, schema, and sitemap decisions.
- Query/filter URLs are Search Result URLs, not SEO landing pages.
- No search-volume, keyword-difficulty, CPC, or traffic data was available. Every keyword theme below requires external keyword validation before commissioning content.

## 3. Step 11.1 current SEO audit

### 3.1 Existing public route taxonomy

| Layer                  | Canonical route shape                                          | Dominant intent                          | Current state                                                                 |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------- |
| Home                   | `/{locale}`                                                    | Navigational / mixed                     | Indexable hub                                                                 |
| Professional directory | `/{locale}/professionnels-de-sante`                            | Transactional discovery                  | Indexable clean hub; filters noindex                                          |
| Specialty              | `/{locale}/professionnels-de-sante/{specialtySlug}`            | Transactional discovery                  | Resolves for active taxonomy; indexes with at least one published result      |
| Specialty × City       | `/{locale}/professionnels-de-sante/{specialtySlug}/{citySlug}` | Local transactional                      | Indexes at three relevant published results and other quality signals         |
| Professional profile   | `/{locale}/professionnel/{slug}`                               | Navigational / transactional             | Published profiles only; canonical does not contain city or specialty         |
| Company directory      | `/{locale}/entreprises`                                        | Transactional discovery                  | Indexable clean hub; filters noindex                                          |
| Company profile        | `/{locale}/entreprise/{slug}`                                  | Navigational / transactional             | Published profiles only; canonical does not contain category or city          |
| Equipment hub          | `/{locale}/materiel-medical`                                   | Transactional discovery                  | Indexable hub                                                                 |
| Equipment Type         | `/{locale}/materiel-medical/{equipmentSlug}`                   | Transactional discovery                  | Indexes with at least one published Company result                            |
| Equipment Type × City  | `/{locale}/materiel-medical/{equipmentSlug}/{citySlug}`        | Local transactional                      | Indexes at three relevant published Company results and other quality signals |
| Home-care hub          | `/{locale}/services-a-domicile`                                | Transactional discovery                  | Indexable hub                                                                 |
| Service                | `/{locale}/services-a-domicile/{serviceSlug}`                  | Transactional discovery                  | Indexes with at least one mixed Provider result                               |
| Service × City         | `/{locale}/services-a-domicile/{serviceSlug}/{citySlug}`       | Local transactional                      | Indexes at three relevant mixed Provider results and other quality signals    |
| Cities hub             | `/{locale}/villes`                                             | Local discovery                          | Indexable hub                                                                 |
| City hub               | `/{locale}/villes/{citySlug}`                                  | Local transactional discovery            | Indexes at three published Providers and other quality signals                |
| Search                 | `/{locale}/recherche`                                          | Functional search                        | Disallowed and excluded from sitemap                                          |
| Guides hub             | `/{locale}/guides`                                             | Informational discovery                  | Already implemented and indexable; filters noindex                            |
| Guide                  | `/{locale}/guides/{slug}`                                      | Informational / commercial investigation | Already implemented for published localized fixture content                   |
| Author                 | `/{locale}/auteurs/{slug}`                                     | Trust / navigational                     | Already implemented where the author has localized published work             |
| Workspace and sign-in  | `/{locale}/espace/**`, `/{locale}/connexion`                   | Private / authentication                 | `noindex,nofollow`; excluded from public alternates and sitemap               |

There are no canonical Profession-only routes, region routes, province/prefecture routes, neighborhood routes, or category-prefixed guide routes today. Company Category routes (`/entreprises/[categorie]` and `/entreprises/[categorie]/[ville]`) were approved and added in December 2026.

### 3.2 Existing editorial reality

The repository is not editorially empty. It already contains:

- nine editorial category fixtures;
- two author fixtures;
- five published FR/AR guides: choosing a hospital bed, choosing a home-health Professional, renting versus buying a wheelchair, choosing a home oxygen supplier, and preparing a return home after hospitalization;
- one FR/AR draft about preparing a home-rehabilitation session;
- guide and author routes, Article/BlogPosting and Person JSON-LD, localized metadata, discovery links, and sitemap participation;
- no English body fallback: an article without approved EN copy does not resolve in EN and is omitted from article hreflang.

Step 11.1 does not expand this implementation. Step 11.2 must decide whether to migrate these fixtures into the approved content domain, correct their relationships, and re-review their claims and attribution.

### 3.3 Current canonical, hreflang, robots, sitemap, and schema behavior

- Every public SEO document builds one absolute self-canonical from its locale-prefixed clean path.
- Generic public pages emit `fr-MA`, `ar-MA`, and `en-MA` alternates plus `x-default` pointing to FR.
- Guide and author alternates are restricted to locales with approved localized content.
- Filtered and paginated discovery URLs retain the clean landing canonical and become `noindex,follow`.
- Search, sign-in, and private workspace paths are disallowed or noindexed and are not sitemap landings.
- The current sitemap is one runtime sitemap. It includes indexable hubs, qualifying entity/local combinations, localized published guides/authors, and published Provider profiles.
- Base Specialty, Service, and Equipment Type landings currently need at least one relevant published result. Local combinations and City hubs use `DEFAULT_MIN_RESULTS_FOR_INDEX = 3` plus unique metadata, local relevance, and useful content.
- Empty or thin pages may remain useful and resolvable but are noindex and absent from the sitemap.
- Provider and directory JSON-LD is built from safe public projections. Editorial pages currently use `BlogPosting`, `BreadcrumbList`, `Organization`, and real `Person` author data.

### 3.4 Intent ownership and current gaps

| Intent                       | Authoritative owner                                 | Editorial support allowed                                               | Do not create                                                        |
| ---------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Find a cardiologist          | Specialty discovery                                 | How to prepare to choose/contact one, if medically reviewed             | A guide titled as another directory                                  |
| Find a provider in Agadir    | City hub or applicable entity × city landing        | A materially distinct local explainer only with original local evidence | Generic “healthcare in Agadir” doorway copy                          |
| Find home nursing            | Service discovery                                   | Preparation, selection, scope, and safety guides                        | `guides/infirmier-a-domicile` targeting the same find-provider query |
| Find/rent/buy a hospital bed | Equipment discovery                                 | Selection criteria and rent/buy considerations                          | Product, Offer, inventory, or duplicate city article                 |
| Find a Company               | Company directory/profile                           | How to evaluate a supplier                                              | Company-category article masquerading as a directory                 |
| Learn about a Specialty      | Future reviewed informational cluster, if justified | Educational scope and care-navigation content                           | Diagnosis or treatment advice without governance                     |

The strongest gaps are broad Pillars, explicit parent/cluster ownership, CMS-backed entity relationships, editorial review governance, and a publication gate that combines translation, uniqueness, evidence, and transactional-supply checks.

### 3.5 Existing cannibalization risks

1. A guide can reuse an exact Service or Equipment name and drift into the same “find/provider in city” intent.
2. Existing editorial category slugs resemble transactional route names; category filters must never become canonical category landing pages without a separate decision.
3. A city guide can collide with the City hub, entity × city landing, and filtered directory simultaneously.
4. “Profession,” “Specialty,” and “Service” are distinct domain concepts but can share natural-language labels; editorial relationships must use typed IDs, not labels.
5. Existing fixture relation `specialty_nurse -> infirmier` appears to point a Profession-like slug at a Specialty-shaped relation and must be reviewed before migration.
6. English UI availability can create an expectation of English content; silently showing French would produce mixed-language and duplicate-intent problems. Current no-fallback behavior is correct.

### 3.6 Opportunity and risk summary

Strongest Pillar opportunities:

1. Home healthcare and assistance in Morocco.
2. Choosing medical equipment for home use.
3. Rehabilitation and mobility at home.
4. Choosing a healthcare Provider, as a later cross-cutting Pillar once duplication with family-specific selection guides is controlled.

Strongest programmatic opportunities are the three already modeled transactionally: Specialty × City, Service × City, and Equipment Type × City. Company Category × City was approved in December 2026. Profession × City is a discovery candidate, not an approved route family.

Major thin-page risks are city permutations, taxonomy existence being mistaken for demand, one-result parent landings with generic copy, localized pages with translated chrome but missing body content, and editorial pages assembled from variables rather than original guidance.

Major YMYL risks are unsupported medical claims, fabricated review credentials, stale guidance, emergency ambiguity, promotional bias toward listed Providers, unsafe oxygen/respiratory advice, and schema that claims authorship/review not visible on the page.

## 4. Search-intent architecture

One URL has one dominant intent. Secondary intents may be served only when they help the same user journey.

| Intent layer             | Purpose                                                                    | Canonical page owners                              | Primary CTA                                                     |
| ------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Transactional            | Find a suitable Provider or offering                                       | Directories, discovery landings, Provider profiles | Browse or contact real published Providers                      |
| Informational            | Understand a topic or prepare for a care decision                          | Pillars and Clusters                               | Continue to a related guide or relevant discovery page          |
| Commercial investigation | Compare selection criteria, supplier capabilities, rent/buy considerations | Narrow Clusters                                    | Explore the canonical Equipment, Service, or Provider directory |
| Local informational      | Explain genuinely local access/context                                     | Rare evidence-rich Cluster                         | Browse the existing City or entity × city landing               |
| Navigational             | Reach a known entity                                                       | Provider and author profiles, hubs                 | Visit that entity or its published content                      |

## 5. Pillar-family decisions

| Candidate family                  | Decision                             | Reason and boundary                                                                                                                        |
| --------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Healthcare Professionals          | Defer as a broad Pillar              | Too close to the Professional directory; use a later “choosing a Provider” Pillar and specific reviewed Clusters                           |
| Medical Specialties               | Defer                                | Current reviewed catalog is small and medical/YMYL depth is high; transactional Specialty pages remain authoritative                       |
| Home healthcare / services        | **Approve P1**                       | Strong real Service taxonomy, mixed Provider supply model, clear informational questions, and direct discovery destinations                |
| Medical equipment                 | **Approve P2**                       | Four categories and fourteen Equipment Types support useful selection/comparison depth and Company conversion                              |
| Elderly care / assistance         | Nest under P1                        | Strong topic, but currently one part of the Assistance and Home Care system; avoid a premature parallel hub                                |
| Rehabilitation / physiotherapy    | **Approve P3**                       | Supported by Profession, Specialty, Service, and Equipment taxonomies; needs strict scope boundaries                                       |
| Healthcare by City                | Reject as a default editorial Pillar | City hubs already own local discovery. Create a city guide only when original local evidence produces a different intent                   |
| Choosing healthcare Providers     | Approve for Phase 2                  | Valuable cross-cutting family, but first consolidate the existing home-provider guide and avoid repeating every family’s selection content |
| Choosing/renting/buying equipment | Nest under P2                        | It is a strong Cluster family, not a separate top-level Pillar                                                                             |

The Phase 1 launch is three Pillars (P1–P3). P4 “Choosing a healthcare Provider” is conditional on external keyword validation and a completed cannibalization brief.

## 6. URL architecture

Use the established canonical editorial model:

```text
/{locale}/guides
/{locale}/guides/{stablePublicSlug}
/{locale}/auteurs/{stableAuthorSlug}
```

Rules:

- Pillars, Clusters, and standalone guides share `/guides/{slug}`; do not create `/pillars`, category folders, or localized route taxonomies.
- The same stable Public Slug identifies one editorial entity in every locale. Titles and body copy are localized; the slug does not regenerate after publication.
- Category, role, author, taxonomy relations, or Pillar parent changes do not change the canonical URL.
- Guide search/category query strings are functional and `noindex,follow`, canonicalizing to `/guides`.
- A retired slug needs an explicit permanent redirect to the replacement when there is a true successor; otherwise an archived guide is removed from discovery and sitemap and should return a deliberate gone/not-found response per the later retention decision.
- Do not introduce city into an editorial URL merely because a guide mentions a city.

## 7. Cannibalization policy

Every proposed content brief must record: dominant intent, semantic keyword theme, existing competing URL, justification, canonical URL, related entity, primary CTA, and links in/out.

Hard rules:

1. The clean transactional route owns all “find,” “directory,” “near me,” and provider-list intent.
2. A guide may target “how to choose,” “what to prepare,” “rent versus buy,” “questions to ask,” or “what the service involves,” but its title, introduction, and metadata must preserve that distinction.
3. No editorial `Service × City`, `Equipment × City`, `Specialty × City`, or generic “healthcare in City” template family.
4. A local editorial guide requires original, maintainable local information not already expressed by provider counts or directory cards: official access pathways, documented facilities/context, or a reviewed city-specific process. A city name substitution is insufficient.
5. When an existing guide and proposed page overlap, consolidate into the stronger entity; do not canonicalize two substantive pages to one another as a substitute for consolidation.
6. Category filters do not become indexable category pages by default.
7. A guide must relate through typed entity IDs. Similar display labels never justify treating a Profession, Specialty, and Service as interchangeable.
8. Search Result URLs never receive editorial backlinks as if they were permanent landings; links point to clean canonical routes.

## 8. Programmatic SEO architecture

The decision unit is an eligible canonical landing, not a Cartesian-product row.

| Combination             | Intent / template                         | Decision                       | Data and index gate                                                                                                                                                                                 | Canonical, noindex, sitemap                                                                                                     |
| ----------------------- | ----------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Profession × City       | Find a type of Professional locally       | **Deferred**; no current route | Active Profession and City; at least 3 distinct published Professionals with authoritative physical-city relation; unique intent versus Specialty; useful unique intro; externally validated demand | Until approved, use directory filters (`noindex`) or City hub. Future clean route self-canonical and sitemap only when eligible |
| Specialty × City        | Find specialists locally                  | **Keep existing**              | Active compatible Specialty and City; >=3 relevant published Professionals; unique localized metadata; local relevance; useful content                                                              | Eligible route self-canonical and in sitemap; thin route self-canonical but `noindex` and absent                                |
| Service × City          | Find home-care delivery locally           | **Keep existing**              | Active Service and City; >=3 distinct relevant published Professionals/Companies; explicit Service relation plus valid physical-city behavior; unique content                                       | Same as above; never replace with a city article                                                                                |
| Equipment Type × City   | Find Companies offering equipment locally | **Keep existing**              | Active Equipment Type and City; >=3 relevant published Companies; real capability relationship; unique content                                                                                      | Same as above; no Product/Offer semantics                                                                                       |
| Company Category × City | Find a type of Company locally            | Approved (December 2026): `/entreprises/[categorie]/[ville]` | Active category and City; >=3 distinct published Companies with category and authoritative physical-city relation; intent not better served by Equipment/Service; original useful content           | Below the threshold the page stays `noindex` and out of the sitemap; filtered directory URLs stay `noindex`. |

Additional quality gate for all future programmatic pages:

- source entities are active and canonical;
- provider count is computed from published public relationships, never fixtures;
- localized display data exists for the requested locale; no implicit FR body fallback for EN;
- page-specific value includes more than variable-swapped title and intro;
- the page has at least one crawlable parent/hub link and useful sibling links;
- no stronger canonical landing owns the same intent;
- content and counts can be refreshed without table-wide unbounded reads;
- eligibility loss removes the URL from sitemap and sets `noindex,follow` without redirecting users to an irrelevant page.

The current threshold of three is a minimum supply signal, not a guarantee of quality. Before launch, validate it against Search Console behavior and real result diversity. Do not lower it to manufacture coverage.

## 9. Entity/content relationship architecture

One guide has:

- exactly one `primaryPillarId` when role is Cluster;
- zero or one primary semantic target among Profession, Specialty, Service, Service Category, Company Category, Equipment Category, Equipment Type, City, or Region;
- zero or more secondary typed relations;
- one explicit primary CTA destination selected from an existing clean route;
- optional secondary CTAs;
- curated related guides rather than automatic label matching.

Conceptual graph:

```text
Pillar <-> Cluster
   |          |
   +---- typed taxonomy/geography relation
                    |
                    v
          canonical discovery landing
                    |
                    v
          published Provider profile
                    |
                    v
              public Lead form
                    |
                    v
             private Provider CRM
```

The relationship stores identity, not copied taxonomy names. Rendering resolves localized names from the Morocco catalogs. Archiving a taxonomy entity does not silently rewrite an article; Step 11.2 needs a broken-relation review state.

## 10. Internal-link rules

### Pillar

- Link to every primary Cluster in a structured, curated section.
- Link to the few canonical transactional hubs/entities that represent the topic.
- Link to major city/discovery pages only where the body has a genuine local reason and the target is indexable.
- Receive a contextual link from every child Cluster and from relevant discovery pages where it improves the user journey.

### Cluster

- Link once prominently to its parent Pillar.
- Link to one primary clean transactional destination.
- Link to two to five genuinely adjacent sibling Clusters when available.
- Use a CTA that states the real action: browse, compare listed Providers, or contact a Provider. Never promise booking or availability.

### Transactional and Provider pages

- Discovery pages may show one to three curated educational links tied to the exact taxonomy entity, never a site-wide keyword block.
- Provider profiles may link to neutral education only when it helps interpret a listed service/equipment relationship. Editorial content must not imply endorsement, rank advantage, or medical review by that Provider.

### Anchor text

- Write natural, localized, descriptive anchors that identify the destination.
- Vary phrasing where it improves comprehension; do not rotate synonyms mechanically.
- Avoid repetitive exact-match site-wide anchors, hidden links, misleading action verbs, and mixed-language anchors.
- Arabic anchors and surrounding sentence direction must be tested in RTL layouts.

## 11. Multilingual architecture

The editorial entity is shared; publication readiness is locale-specific.

| Concern             | Rule                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR                  | Independent reviewed title, metadata, body, anchors, image alt, sources, and dates; current default and `x-default` target                                   |
| AR                  | Independent reviewed Arabic copy and RTL QA; not a string-by-string layout assumption                                                                        |
| EN                  | Independent approved English copy; never render French article body under `/en`                                                                              |
| Missing translation | Return not found for that localized guide, omit it from locale listings and sitemap, and do not emit that hreflang alternate                                 |
| Canonical           | Self-canonical for each published localized version; never canonicalize EN to FR because FR was first                                                        |
| Hreflang            | Reciprocal set containing only published localized versions, including self; `x-default` points to eligible FR when present, otherwise the first eligible FR/AR/EN version                 |
| Slug                | One stable Public Slug across locales                                                                                                                        |
| Dates               | Publication/review dates belong to each locale when translation review timing differs; Step 11.2 must choose whether entity and locale dates are both stored |

Static UI messages remain in next-intl. Editorial Country Data belongs in the future Morocco content domain, not message catalogs.

## 12. Metadata and structured data

### Metadata

- Unique localized title, description, H1, and summary for every indexable guide.
- Pillar metadata signals broad educational scope; Cluster metadata states the specific question or decision.
- No city or taxonomy name injection unless the body provides corresponding unique value.
- Open Graph copy and image alt are localized and approved.
- `dateModified` changes only for substantive reviewed edits, not incidental rebuilds.

### Schema

| Page            | Recommended types                                                          | Conditions                                                                                          |
| --------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Pillar          | `Article` + `BreadcrumbList` + publisher `Organization`                    | Prefer `Article` for an authoritative evergreen resource                                            |
| Cluster / guide | `Article` or `BlogPosting` + `BreadcrumbList`                              | Type must match visible editorial presentation                                                      |
| Author          | `Person` only for a real individual; `Organization` for the editorial team | Claims, credentials, bio, and links must be visible and verified                                    |
| FAQ content     | No default FAQ schema                                                      | Use only if visible Q&A exists and current search-engine eligibility supports the site/content type |

Do not apply `Product`, `Offer`, `Review`, aggregate ratings, or medical-treatment schema to editorial guides unless a later, evidence-based use case genuinely satisfies the vocabulary and visible-content rules. Content schema and Provider schema remain separate graphs even when linked.

Current official references to re-check at implementation time:

- Google Article structured data: https://developers.google.com/search/docs/appearance/structured-data/article
- Google structured-data policies: https://developers.google.com/search/docs/appearance/structured-data/sd-policies
- Google localized-version guidance: https://developers.google.com/search/docs/advanced/crawling/localized-versions
- Google spam policies (doorway/scaled content): https://developers.google.com/search/docs/essentials/spam-policies
- Google AI-search guidance: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide

## 13. Indexability matrix

| Page state/type                                  | Robots                                                                 | Canonical                              | Sitemap | Hreflang                                  | Schema                                                       |
| ------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------------------- | ------- | ----------------------------------------- | ------------------------------------------------------------ |
| Published localized Pillar passing quality gates | `index,follow`                                                         | Self                                   | Yes     | Published locales only                    | Article + breadcrumb + truthful author/publisher             |
| Published localized Cluster/guide passing gates  | `index,follow`                                                         | Self                                   | Yes     | Published locales only                    | Article/BlogPosting + breadcrumb                             |
| Programmatic entity page meeting all gates       | `index,follow`                                                         | Self                                   | Yes     | Locales with complete localized page data | Matching directory/breadcrumb schema, not Article            |
| Programmatic page below threshold                | `noindex,follow`                                                       | Self clean URL                         | No      | Omit from indexable alternate set         | Optional accurate base schema only; no rich-result inflation |
| Filtered directory or guides query               | `noindex,follow`                                                       | Clean hub/entity landing               | No      | No query-string alternates                | None beyond accurate page-level navigation if useful         |
| Thin City page                                   | `noindex,follow`                                                       | Self clean City URL                    | No      | Do not advertise as indexable alternate   | Accurate directory/breadcrumb only                           |
| Draft/submitted/under review/rejected            | Not public; authenticated preview `noindex,nofollow`                   | None/publicly inaccessible             | No      | No                                        | No public schema                                             |
| Archived                                         | Removed from listings and sitemap; `noindex` if temporarily resolvable | Self until retention/redirect decision | No      | No                                        | No Article rich-result markup                                |
| Locale without approved translation              | Not found                                                              | None                                   | No      | Omitted                                   | None                                                         |

Publication gate for Pillars/Clusters: published lifecycle state, approved locale, complete metadata/body, real author or Organization attribution, source/review compliance, primary intent distinct from existing routes, valid primary CTA, no broken required relationships, and editorial quality approval.

## 14. Sitemap architecture

At current scale, one runtime sitemap is acceptable. The target design should support a Morocco-local sitemap index with logical partitions when URL volume or operational ownership warrants it:

1. `sitemap-core-discovery`: hubs and eligible canonical discovery landings.
2. `sitemap-providers`: published Professional and Company profiles.
3. `sitemap-editorial`: published localized Pillars, Clusters, guides, and eligible authors.
4. `sitemap-programmatic`: eligible local/entity combinations if their volume justifies separation.

Every partition is canonical-only, locale-aware, and generated from bounded/indexed read paths. Exclude drafts, previews, archived items, filters, search, private pages, missing translations, thin/noindex pages, and fixtures not representing published Country Data. Splitting sitemaps changes observability, not indexability policy.

## 15. Content quality, YMYL, security, and AI discoverability

### YMYL editorial standard

- Educational and navigational, never diagnostic or a substitute for individualized care.
- Cite primary or authoritative sources for medical, regulatory, safety, and administrative claims; record source title, organization, URL, and publication/access date.
- Show author, publisher, original publication date, substantive update date, and medical reviewer only when a real review occurred.
- Keep a claim-level or section-level review trail for high-risk topics such as oxygen, CPAP/BiPAP, post-operative care, medication, warning signs, and emergency decisions.
- State emergency guidance where context requires it, using reviewed Morocco-appropriate wording.
- Separate neutral education from directory listings and commercial relationships. Listing or verification is not medical endorsement.
- Ban fabricated credentials, unsupported outcomes, “best” rankings without a published methodology, and invented prices.

### Security and integrity requirements for Step 11.2

- Enforce server-side RBAC for create, edit, review, publish, archive, author/credential management, and preview access.
- Use structured, validated content blocks; do not accept or render arbitrary HTML, script, iframe, event handlers, or unsafe URL schemes.
- Escape JSON-LD with the existing safe serializer and validate all schema fields against visible approved content.
- Keep drafts, reviewer notes, user IDs, private emails, preview tokens, and audit metadata out of public DTOs, URLs, logs, metadata, and schema.
- Use unguessable, expiring, least-privilege preview access or authenticated previews; force `noindex,nofollow` and prevent cache leakage.
- Validate relationship IDs server-side inside Morocco; never accept cross-country or arbitrary document references.
- Record an immutable-enough publication/audit history: actor, transition, timestamp, locale, and revision.
- Apply bounded pagination, indexed queries, explicit validators, output projections, and rate limits where public search can be abused.
- Sanitize and validate outbound source URLs and image assets; do not server-fetch arbitrary author-supplied URLs.

### AI/GEO discoverability

- Begin each guide with a concise, attributable answer or scope statement.
- Use explicit definitions and typed entity names consistently.
- Prefer descriptive headings, short answer sections, comparison tables, decision checklists, and sourced facts when they genuinely aid readers.
- State geographic scope (“Morocco”) and the difference between physical location and Service Area where relevant.
- Link claims to sources and next steps to real discovery pages.
- Show authorship and review/update dates plainly.
- Do not generate separate pages for query variations or stuff question lists for LLM retrieval. People-first usefulness is the gate.

## 16. Frontend and delivery architecture for the later implementation

These are constraints for Step 11.2+, not implementation in Step 11.1:

- Keep route pages as server components and fetch the article, author, relations, and adjacent content in parallel where independent.
- Fetch only the fields needed by the public view; do not serialize CMS records, permissions, or revision history into client components.
- Represent article blocks through explicit composable block components and explicit Pillar/Cluster variants, not a component with many boolean mode props.
- Keep stateful search/filter widgets isolated from static article rendering so most content remains server-rendered and low-JavaScript.
- Resolve relationship links centrally from typed variants (`service`, `equipment`, `city`, etc.); do not let content authors enter canonical internal URLs manually.
- Cache only published public projections with a deliberate invalidation/revalidation policy; never share mutable request state at module scope.
- Maintain RTL-safe logical CSS and localized date/number formatting.

## 17. Priority model

Score a proposed item from 0–3 on each factor, with evidence attached:

| Factor                         | Weight | Evidence                                                            |
| ------------------------------ | -----: | ------------------------------------------------------------------- |
| User/search intent clarity     |      3 | SERP/keyword validation and a one-sentence intent                   |
| Business/conversion value      |      3 | Direct path to a real discovery landing and Lead opportunity        |
| Published directory supply     |      3 | Count and diversity of relevant published Providers                 |
| Topical importance             |      2 | Contribution to an approved Pillar and user journey                 |
| Editorial feasibility/evidence |      2 | Qualified author/reviewer and authoritative sources available       |
| Unique value                   |      3 | Original decision support, data, or synthesis beyond variable swaps |
| Cannibalization risk           |     -3 | Overlap with a stronger existing URL                                |
| YMYL/staleness burden          |     -2 | Review cost and harm if outdated                                    |

This is a prioritization method, not a forecast. Require a minimum evidence packet rather than treating the sum as automatic approval. Search volume, difficulty, and competitive viability remain “Requires external keyword validation.”

## 18. Initial publishing roadmap

### Phase 0 — reconcile what already exists

- Inventory the five published fixtures and one draft against this topical map.
- Verify every author identity/credential, medical claim, source, CTA, and typed relation.
- Fix or retire mismatched relationships; define migration without changing stable published slugs.
- Establish baselines in Search Console: indexation, impressions by landing type, and cannibalizing query pairs.

### Phase 1 — establish topical depth

- Publish P1 Home healthcare, P2 Medical equipment, and P3 Rehabilitation/mobility only after locale-specific review.
- Migrate the five valid existing articles as Clusters instead of duplicating them.
- Add the first 9–12 high-priority Clusters from the companion map, paced by review capacity.
- FR and AR may launch independently per approved translation. EN waits for approved English copy. Existing Guides initially remain Standalone until a real approved Pillar exists.

### Phase 2 — deepen proven families

- Add remaining P1–P3 Clusters where directory supply and external keyword research support them.
- Evaluate P4 Choosing a healthcare Provider and carefully scoped Specialty education.
- Add reciprocal curated links from discovery pages after observing user value.

### Phase 3 — controlled programmatic expansion

- Measure existing Specialty/Service/Equipment × City landings before adding any route family.
- Consider Profession × City only after demand, supply, uniqueness, and cannibalization gates pass.
- Consider rare city informational guides only from an evidence-backed editorial brief; never bulk-generate them.

## 19. CMS requirements for Step 11.2

The future Morocco content domain must support:

1. One Public Guide Article identity with stable Public Slug and role `pillar | cluster | standalone`.
2. Locale-owned translation records/content with independent workflow and publishability.
3. Lifecycle transitions at least `draft -> in_review -> published -> archived`, with rejection/revision behavior defined; map existing fixture statuses during migration rather than copying them blindly.
4. Parent Pillar validation for Clusters and prevention of cycles.
5. Typed relationships to Profession, Specialty, Service, Service Category, Company Category, Equipment Category, Equipment Type, City, and Region.
6. One primary CTA plus curated secondary CTAs resolved from typed entities and canonical route builders.
7. Curated related guides and ordering for Pillar navigation.
8. Structured content blocks, headings/anchors, tables, callouts, images, alt text, summaries, sources, disclaimers, and reading-time derivation.
9. Locale-specific SEO title/description, Open Graph fields, publication/update/review dates, and explicit indexability gate results.
10. Real authors, Organization authorship, optional real reviewers, credential evidence/status, and public attribution rules.
11. Revision history, workflow audit, broken-relation checks, preview security, and publication validation.
12. Bounded public queries for article by slug/locale, Pillar children, related content, hubs, sitemap eligibility, and author pages.
13. No implicit translation fallback, no automatic city/article generation, and no cross-country references.

## 20. Decisions and trade-offs

- **One guide entity with roles** avoids duplicated rendering/workflows while preserving distinct information architecture. The trade-off is stronger validation by role.
- **Stable `/guides/{slug}` URLs** preserve the current public contract and avoid category migration churn. The trade-off is that hierarchy is expressed by links and breadcrumbs rather than URL nesting.
- **Transactional pages keep intent ownership** protects conversion paths and reduces cannibalization. The trade-off is fewer indexable editorial permutations.
- **Independent locale publication** prevents mixed-language fallback and false hreflang. The trade-off is uneven locale inventory until translations are approved.
- **Gated programmatic SEO** favors a smaller defensible index over coverage. The trade-off is slower expansion but lower doorway/thin-content risk.

## 21. Approval condition

Architecture approval means Step 11.2 may design the Morocco content domain against these constraints. It does not approve every proposed topic or programmatic family; each still needs its content brief, evidence, and publication gate.

**STEP 11.1 SEO INFORMATION ARCHITECTURE LOCKED — READY FOR STEP 11.2 CONTENT DOMAIN**


## 21. Milestone implementation boundary (11.1 + 11.2 + 11.3A)

Implemented now: normalized Morocco Editorial domain; internal structured writes;
insertion-only fixture migration; shared locale/dependency resolvability;
bounded complete public traversal; eligible discovery links and Author identity;
truthful Organization attribution; publication-aware metadata and HTTP alternate
suppression; separately authorized Studio fixture UI.

Deferred: live Studio CMS reads/writes, publishing/review workflow UI, revision
history, Media backend/storage, invitations/team management, AI, analytics,
Search Console, and new Pillar content. Section 19 is the target capability list,
not a claim that all those capabilities ship now. The current migration imports
Standalone Guides and preserves subsequent edits on every rerun.

The editorial `x-default` convention is eligible FR first, then the first
available eligible version in FR/AR/EN order. A missing FR or EN URL is never
advertised. Details and reproducible commands are in the Morocco
`docs/editorial-domain.md`.

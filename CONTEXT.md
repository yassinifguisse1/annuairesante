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
The stable, human-readable identifier used in a published URL for one entity inside one Country Application. It does not change when the display name changes, and it stays the same across French, Arabic, and English under the current Morocco routing policy.
_Avoid_: ID in the path, regenerated slug, query-string identifier, locale-specific duplicate entity

**Indexability Status**:
Whether a resolvable public page may be treated as a canonical landing page for search engines.
_Avoid_: Automatically indexed combination, thin doorway page

**Canonical URL**:
The single preferred public URL for one entity or one search intent inside a Country Application.
_Avoid_: Filtered URL, search-result URL, city-scoped profile URL

**Search Result URL**:
A functional filtered or query URL that helps visitors search. It is not a canonical landing page.
_Avoid_: SEO landing page, indexable filter combination

**Public Directory Read Model**:
The explicit, validator-backed projection used by a Country Application to expose published Professional and Company facts. It contains only public identity, approved localized narrative, canonical taxonomy relationships, explicit Physical Locations and Service Areas, safe public contacts, public affiliations, and the derived public verification badge. It is distinct from stored domain records and from private workspace/admin projections.
_Avoid_: Returning raw Convex documents, exposing lifecycle or actor IDs, using frontend fixtures as runtime providers

**Static UI copy**:
User-facing chrome owned by a Country Application and stored in next-intl message files (`navigation`, `hero`, `seo`, and other UI namespaces).
_Avoid_: Putting company names, professional bios, or Convex-managed fields into message files

**Localized Country Data**:
Dynamic records that later live in that Country Application’s Convex deployment, with per-locale fields on the same business record (`nameFr` / `nameAr` / `nameEn`, or `translations.fr` / `translations.ar` / `translations.en`). Morocco currently publishes French (`fr`, LTR), Arabic (`ar`, RTL), and English (`en`, LTR). Locales never create duplicate business records.
_Avoid_: A shared cross-country translation table, one record per locale

**Anonymous Visitor**:
A person browsing public pages without an authenticated account or Country User record.
_Avoid_: Provisioning on browse, stored visitor role

**Authenticated Visitor**:
An authenticated person with an active Country User record. They may permanently have zero Professional memberships, zero Company memberships, and zero administrative privileges while still using the normal account space.
_Avoid_: Visitor role assignment, forced Provider Onboarding, provider account type

**Provider Member**:
An active Country User with one or more entity-scoped Professional Member or Company Member relationships. A Provider Member may manage Professionals and Companies simultaneously and may independently have administrative permissions.
_Avoid_: Global professional/company user role, exclusive provider type, inferred admin access

**Professional Profile**:
The public page and source-of-truth record for one healthcare professional inside a Country Application. Its Canonical URL is `/{locale}/professionnel/{slug}` and does not include city or specialty. A Professional is not a Country User, Profession, Specialty, Service, Company, Author, or CRM contact. An authenticated Country User may create their own draft Professional and owner membership atomically; administrator create remains available for operators. Unclaimed profiles with zero members stay valid.
_Avoid_: City-scoped profile URL, specialty-prefixed profile URL, authenticated user equals Professional, countryUsers.type = professional

**Professional Member**:
An authenticated Country User allowed to manage one Professional profile (`owner` or `manager`). Membership is N:M and entity-scoped. A Professional owner is not a platform owner. Members cannot publish or verify themselves.
_Avoid_: countryUsers.professionalId, self-assignment, platform_owner

**Professional Profession**:
The reviewed assignment of a canonical Profession to a Professional. A Professional may hold more than one Profession, with at most one active primary. Profession names are never stored as free text on the Professional.
_Avoid_: profession: "Doctor" string field

**Professional Specialty**:
The reviewed assignment of a canonical Specialty to a Professional, always under an assigned Profession and an active `professionSpecialties` compatibility row.
_Avoid_: Specialty stored as an array on Professional, incompatible Profession/Specialty pair

**Professional Service**:
The reviewed assignment of a canonical Service to a Professional. Services are not Specialties.
_Avoid_: Home Nursing as a Specialty, Cardiology as a Service

**Spoken Language**:
A canonical language a Professional can speak. It is independent from website locales (`fr`, `ar`, `en`). Morocco currently seeds only reviewed spoken languages already present in product copy.
_Avoid_: professional.language = Locale, generated world language database

**Professional Location**:
A Professional’s optional physical address, linked to a Geography Physical Location. It is not a Service Area. Provider members create a **new** Physical Location through a domain-scoped operation; they cannot attach an arbitrary existing Location ID or receive `geography.manage`. Administrator location linking remains available.
_Avoid_: Duplicating address fields on Professional, geography.manage for providers

**Professional Service Area**:
The geographic scope in which a Professional can provide service (region, province/prefecture, city, or neighborhood). It is independent from every Physical Location. V1 coverage is provider-level, not per-service.
_Avoid_: Fake address, inferred radius, nullable polymorphic scopeId

**Professional Contact Method**:
A Professional-owned phone, WhatsApp, email, or website used for public or private contact. Account email and auth identity are never public contact methods. Public queries return only active public methods.
_Avoid_: Exposing Convex Auth email, javascript: or data: website URLs

**Company Profile**:
The source-of-truth listing for one healthcare organization inside a Country Application. Its Canonical URL is `/{locale}/entreprise/{slug}` and does not include city, category, Branch, or an internal ID. A Company is not a Country User, Company Category, Service, Equipment Type, Branch, Professional, CRM account, or Verification record. An authenticated Country User may create their own draft Company and owner membership atomically; administrator create remains available for operators. An unclaimed Company with zero members is valid.
_Avoid_: City-scoped company URL, category-prefixed profile URL, authenticated user equals Company, countryUsers.type = company

**Company Member**:
An active, entity-scoped N:M relationship allowing one Country User to act as `owner`, `manager`, `sales`, or `staff` for one Company. Company owner is not Platform owner. Owners and managers may manage ordinary Company data; sales and staff receive no profile-management authority in this phase. Members cannot publish, verify, grant platform permissions, or act on another Company. They may create a new Branch plus a new Physical Location through a domain-scoped operation without receiving `geography.manage`.
_Avoid_: `countryUsers.companyId`, Country-level `company_owner` as entity ownership, self-assignment

**Company Category Link**:
The normalized assignment of a canonical Company Category to a Company. A Company may have several active categories and at most one active primary category.
_Avoid_: Free-text category on Company, Company Category equals Service

**Company Service**:
The normalized assignment of a canonical Service to a Company. In V1 it is Company-level capability, independent from Service Areas and Branches.
_Avoid_: Service label arrays, nullable branchId, Service-specific coverage

**Company Equipment**:
The normalized assignment of an Equipment Type to a Company together with typed sale, rental, delivery, installation, and maintenance capabilities. At least one capability is required. Equipment Type says what the equipment is; Company Equipment says how one Company offers it.
_Avoid_: Price, stock, SKU, capabilities on Equipment Type, nullable branchId

**Company Branch**:
An optional physical Company establishment linked to one validated Physical Location. Branches can be active, inactive, or archived, may be public or private, and have at most one active primary per Company. A Company may have no Branches. There are no Branch profile routes or Branch slugs. Provider members create a new Location with the Branch; they cannot submit an arbitrary existing Location ID.
_Avoid_: Address fields copied onto Branch, mandatory Branch, invented Branch route

**Company Service Area**:
The explicit Region, Province / Prefecture, City, or Neighborhood hierarchy in which a Company operates. It is Company-level in V1 and is never inferred from a Branch Physical Location.
_Avoid_: `scopeId: string`, radius inferred from address, Service-specific coverage

**Company Contact Method**:
A Company-scoped phone, WhatsApp, email, or safe HTTP(S) website. Public projections include only active methods marked public and never copy a Country User or Convex Auth email.
_Avoid_: Account email as Company email, unsafe URL scheme, nullable Branch scope

**Branch Contact Method**:
A phone, WhatsApp, email, or safe HTTP(S) website belonging to one Company Branch. It is modeled separately from Company Contact Methods and is public only when both the Branch and contact are active and public.
_Avoid_: `companyContactMethods.branchId?`, private contact in public projection

**Medical Equipment Page**:
A public discovery page for one equipment type, optionally combined with a city, that lists companies offering that equipment. It is not an ecommerce product page.
_Avoid_: Product SKU page, checkout category, automatically indexed product × city combination

**Home Care Service Page**:
A public discovery page for one home-delivered health or support service, optionally combined with a city, that lists mixed Professional and Company providers. It is not a specialty page and it is not a booking page.
_Avoid_: Occupation directory, appointment booking, automatically indexed service × city combination

**City Hub Page**:
A public discovery page for one city inside a Country Application. Its Canonical URL is `/{locale}/villes/{citySlug}`. It links to existing specialty, equipment, and home-care city pages and must not replace those intents or invent nested city URLs. A resolvable city route is not automatically indexable.
_Avoid_: Nested city specialty URL, city product URL, automatically indexed thin city page

**Public Directory Fixture**:
A design/test artifact that may model layout or filtering behavior but is never a production provider source. Production public routes, homepage provider sections, metadata, structured data, and sitemap eligibility use only published Morocco Convex records.
_Avoid_: Demo provider displayed as real, fixture-derived verification, fixture-generated sitemap URL

**Region**:
The highest administrative geography level represented inside one Country Application. A Region contains Provinces / Prefectures and Cities but does not imply service availability.
_Avoid_: Country, service zone, translated duplicate region

**Province / Prefecture**:
The administrative geography level between a Region and a City. Its province-or-prefecture kind is explicit and its parent Region is authoritative.
_Avoid_: Free-form area label, Neighborhood, service zone

**City**:
A stable localized geographic entity belonging to one Province / Prefecture and one matching Region. A City may support public discovery without guaranteeing providers or indexability. Display names may differ by locale; the Public Slug does not.
_Avoid_: Locale-specific city record, provider count, service coverage claim

**Neighborhood**:
A City-scoped geographic entity whose identity and slug are meaningful within that City. Cities are not required to have Neighborhoods.
_Avoid_: Globally unique neighborhood assumption, Service Area assignment

**Physical Location**:
A validated physical address whose Region, Province / Prefecture, City, and optional Neighborhood form one consistent hierarchy.
_Avoid_: Service coverage, provider ownership, branch membership

**Service Area**:
A geographic scope in which a future Professional or Company offers service. It may target a Region, Province / Prefecture, City, or Neighborhood and is independent from every Physical Location.
_Avoid_: Fake address, delivery location, inferred radius around a Physical Location

**Profession**:
The canonical answer to what kind of healthcare professional a person is, independently of the domains in which they specialize.
_Avoid_: Specialty, service, localized duplicate profession

**Specialty**:
The canonical domain of expertise in which a Professional may specialize. A Specialty may apply to more than one Profession and is not itself a service offered to a user.
_Avoid_: Profession title, Service, provider-specific claim

**Service**:
A canonical action or form of help that a future Professional or Company may offer to a user. Similar wording does not make it interchangeable with a Profession or Specialty.
_Avoid_: Profession, Specialty, provider assignment

**Service Category**:
A canonical grouping of related Services used for discovery and administration.
_Avoid_: Provider type, automatically indexable landing page

**Company Category**:
The canonical answer to what type of healthcare organization or company an entity is.
_Avoid_: Individual service, equipment inventory, company record

**Equipment Category**:
A broad canonical family used to group related medical Equipment Types.
_Avoid_: Company capability, product inventory, Equipment Type

**Equipment Type**:
A canonical kind of medical equipment. It describes what the equipment is, not how a particular Company sells, rents, delivers, installs, or maintains it.
_Avoid_: Product SKU, offer, price, availability

**Verification Status**:
The public trust state of a profile: `unverified`, `identity_verified`, and a type-specific verified state (`professional_verified` or `company_verified`). Only that type-specific verified state may show a public “Vérifié” badge. Providers cannot change it.
_Avoid_: Premium equals verified, sponsored equals verified, public verification documents, self-verification

**Verification Request**:
A private, reviewable request by the active owner of one Professional or Company to change that listing’s Verification Status. It is distinct from Claim, Affiliation, Ownership, publication, and platform authorization. Submission creates only the request and its private evidence. Approval updates Verification Status in the same transaction and creates no membership.
_Avoid_: Claim approval side effect, public evidence, provider-written verificationStatus

**Verification Evidence**:
A private file attached to one Verification Request. Only the listing owner and callers with `admin.verification.review` may upload or download it. Storage IDs are persisted; download URLs are never stored. Access is re-authorized on every download.
_Avoid_: Public document URLs, storing getUrl results, manager access to identity documents

**Verification Revocation**:
An administrator-only change of the current listing Verification Status back to `unverified`. It is not rejection and is not an action on each historical approved Verification Request. The approved request, its evidence, and reviewer history remain.
_Avoid_: Rejecting an approved request, deleting verification history, provider self-revocation, generic status patch, one revoke button per historical approval

**Public Guide Article**:
A published, localized editorial resource owned by one Country Application. Its Canonical URL is `/{locale}/guides/{slug}` and its Public Slug remains stable when the title changes. Only published articles with an approved translation for that locale are publicly resolvable. UI chrome may exist in a locale before editorial translation does.
_Avoid_: Category-prefixed article URL, automatically translated article, unpublished public preview

**Provider Workspace**:
The authenticated Morocco area under `/{locale}/espace` where every active Country User has an account home and may manage the Professional and Company memberships they already have. Zero memberships is a valid long-term Authenticated Visitor state. It is not CRM, not an exclusive account type, and not the public directory. Private routes are `noindex, nofollow`.
_Avoid_: SaaS admin template, countryUsers.type, merging Professional and Company into one providers table

**Account Workspace**:
The universal authenticated account hub at `/{locale}/espace`. It renders one personal dashboard for every authenticated account and always shows a personal account section (name, account email, account settings). It composes independent capabilities: an authorized Country User sees an Administration entry point, while Professional and Company activities continue to come only from active entity memberships. An Authenticated Visitor with 0 Professional memberships, 0 Company memberships, and 0 admin permissions is a complete, permanent account state that sees an account-ready dashboard, not an "empty" or incomplete one; adding a Provider activity stays optional and Claim remains a separate entry point. Manually opening it is always valid, including for an administrator with no provider activity.
_Avoid_: Admin account type, forced Admin redirect from `/espace`, forcing a Professional/Company choice at registration, empty-account framing for visitors, hiding provider onboarding from administrators

**Administrative Workspace**:
The separately protected Morocco administration area at `/{locale}/espace/admin`. Visibility in the Account Workspace is derived from effective administrative permissions, but every Administrative Workspace route still enforces authorization server-side.
_Avoid_: Client-side role checks, navbar visibility as authorization, platform_owner-only detection

**Personal Account Settings**:
The private preferences area at `/{locale}/espace/compte` for the current Country User’s display name and preferred language. It belongs to the personal account regardless of any optional provider membership or administrative permission; `/connexion` is reserved for authentication.
_Avoid_: Settings on the authentication page, another profile identity, provider membership required for preferences

**Default Authenticated Destination**:
The capability-aware destination used only after a normal login without a valid explicit `returnTo`. An account with administrative access and zero provider activities opens `/{locale}/espace/admin`; every other account opens `/{locale}/espace`. A safe localized explicit `returnTo` always takes precedence.
_Avoid_: Persisted account mode, redirect loop from `/espace`, external return URL

**Provider Onboarding**:
The optional short self-service flow at `/{locale}/espace/onboarding` that asks which activity to add, then only a public name and slug, then creates a draft entity plus owner membership atomically. Choosing Professional or Company does not change a global account role, and leaving onboarding creates nothing.
_Avoid_: 10-step wizard, signup role picker, claim of an existing listing

**Claim**:
A private, reviewable request by an authenticated Country User to become the owner of one existing published and currently unclaimed Professional or Company listing. Submission creates only the Claim record. Membership is created only by Claim Approval. A Claim is distinct from verification, listing creation, affiliation, and platform authorization.
_Avoid_: Public ownership badge, automatic verification, new listing creation, administrative role grant, membership-before-approval

**Professional Claim**:
A Claim for an existing Professional Profile in which the Claimant explicitly attests that they are the person represented by that profile.
_Avoid_: Claim by an employer, professional verification, identity document published on the profile

**Company Claim**:
A Claim for an existing Company Profile in which the Claimant states an explicit relationship: owner, manager, or authorized representative.
_Avoid_: Professional–Company Affiliation, automatic company verification, generic free-text relationship

**Claimant**:
The active authenticated Country User resolved server-side from the session who submits and may withdraw or answer a Claim. A browser-supplied user ID is never authoritative.
_Avoid_: Anonymous claimant, email address as identity, administrator-selected claimant ID

**Claimable Listing**:
An existing published Professional or Company with zero active memberships of any role at decision time. Draft, suspended, or already managed listings are not claimable.
_Avoid_: `claimed` boolean, owner-only membership check, public search exposing private claim state

**Claim Approval**:
The administrator-only atomic decision that rechecks claimability and Claimant activity, creates or reactivates the entity-scoped owner membership, approves the selected Claim, and supersedes competing open Claims. It never changes publication or Verification Status.
_Avoid_: Client-side multi-step approval, self-approval, verification side effect, platform role grant

**Self-created Professional / Company**:
A draft, unverified listing created by the authenticated Country User together with an active `owner` membership. The browser cannot send profileStatus, verificationStatus, owner IDs, or platform roles. Publication remains an administrator permission.
_Avoid_: Self-publish, self-verify, platform_owner from onboarding

**Provider Location / Branch self-service**:
A Professional or Company member may create a **new** Physical Location through a domain-scoped operation (`createMyProfessionalLocation`, `createMyCompanyBranch`) that also writes the membership-owned relation. Members do not receive `geography.manage` and cannot attach or patch an arbitrary existing Location.
_Avoid_: Sharing geography.manage with providers, linking guessed locationId values

**Professional–Company Affiliation**:
A mutually confirmed directory relationship between one Professional and one Company. It has an explicit pending/active/terminal lifecycle and is managed by entity owners/managers or the delegable `affiliations.manage` support permission. It never grants account access, proves employment, or changes verification. One canonical row is retained per Professional–Company pair.
_Avoid_: Company membership, employment record, verification evidence, duplicate request rows

**Professional Affiliation Branch**:
An optional normalized relationship connecting an active Professional–Company Affiliation to one Branch belonging to that Company. It has its own mutual-confirmation lifecycle; multiple Branch links are allowed. Public visibility additionally requires the Branch to be active and public.
_Avoid_: `branchId` on the Company-level affiliation, branch ID arrays, implied affiliation with every Branch

**Affiliation Request**:
The pending phase of a Professional–Company Affiliation or Professional Affiliation Branch. A Professional-originated request waits for the Company; a Company-originated request waits for the Professional. The receiving side accepts or declines, the initiating side cancels, and a caller proven to manage both sides may activate immediately. It creates no membership, dashboard access, administrative permission, employment claim, or verification evidence.
_Avoid_: Self-acceptance across separate accounts, generic status patch, automatic ownership grant

**Public Author Profile**:
The editorial identity credited on published guide articles inside one Country Application. Its Canonical URL is `/{locale}/auteurs/{slug}`. It may explicitly reference a Professional Profile or Company Profile, but it remains a separate entity and route.
_Avoid_: Merged professional/author profile, inferred qualification, empty indexable author page

**Lead**:
A private customer request directed at exactly one Provider target — one Professional **or** one Company, never both and never neither (a schema-level discriminated union enforces the invariant). It carries a contact snapshot preserved as submitted (name, optional email, optional phone, message), typed source attribution with optional context (Service, Equipment Type, City — attribution only, never a capability claim), an optional authenticated requester reference, and a stable language-neutral CRM status (`new`, `contacted`, `qualified`, `in_progress`, `won`, `lost`, defaulting to `new`). Lead contact data is private operational data and never enters any public projection, sitemap, metadata, JSON-LD, or discovery query. Professional CRM access requires an active owner/manager membership. Company CRM access requires an active owner/manager membership or an active `sales` membership currently assigned to that exact Lead; `staff` and Admin capability without matching membership never grant access. It is not a message thread, a booking, an order, an ecommerce offer, or an account identity.
_Avoid_: Both-target or target-less Lead, `providerId` string foreign key, email as account identity, storing `authSubject` on the Lead, Admin-capability bypass of membership, SKU/price/stock/inventory, public Lead exposure

**Public Lead Submission**:
The Step 10.2 write path by which an anonymous or authenticated Visitor creates a Lead for a **published** Professional or Company through the public `leads/mutations:submitPublicLead` mutation. The target is addressed by public slug and re-resolved server-side (published-only; unpublished/unknown targets return a uniform "not available"). Required: a name, a message, and at least one contact channel (email or phone), all server-validated. The authenticated requester is resolved from trusted server session (never a client-supplied id); anonymous stays absent; `status` is always server-set to `new`. It is protected by a honeypot, a client submission token for idempotency (a repeat is a no-op), and fixed-window rate limits keyed by account and by target (non-PII keys in a separate `leadRateLimits` table). It returns only a minimal receipt (`{ status: "received" }`), grants no Lead read/list/enumeration ability, and never places Lead PII in URLs, logs, metadata, or public projections.
_Avoid_: Client-set status/requester/timestamps, trusting a client `requesterCountryUserId`, submitting to unpublished targets, returning the private Lead, rendering the message as HTML, raw-IP storage, indexable submission endpoints

**Provider Lead Inbox**:
The private workspace in which a Professional owner/manager or Company owner/manager views the Leads addressed to that exact Provider. An active Company Sales member gets an indexed, server-filtered “My Leads” inbox containing only Leads currently assigned to their membership. Professional and Company inboxes remain isolated, and administrative capability alone never grants access.
_Avoid_: Global Lead inbox, public CRM, Admin fallback, client-side assignment filtering, Staff access, mixed-Provider feed

**CRM Pipeline**:
The operational Leads/CRM view inside the Provider Workspace. It presents six stage columns (`new`, `contacted`, `qualified`, `in_progress`, `won`, `lost`) at `.../leads/pipeline`, alongside the Inbox. A narrow status change is guarded by optimistic concurrency on the Lead's `updatedAt` and writes exactly one `leadStatusEvents` record atomically. Professional and Company owners/managers receive Provider-wide indexed columns; active Company Sales members receive assignment-indexed columns containing only their current Leads. Staff and Admin-without-membership remain denied.
_Avoid_: Kanban-only (no keyboard control), drag-and-drop as the sole interaction, generic updateLead/mass assignment, client-set status/actor/timestamps, silent stale overwrite, client-side Sales filtering, Lead deletion, per-status count scans

**Lead Status Event**:
A private, append-only status-transition record (`leadStatusEvents`) written atomically with a genuine Lead status change. It stores the discriminated Provider target (mirroring the Lead), `fromStatus`, `toStatus`, the server-resolved `actorCountryUserId`, and `createdAt`. It never stores `authSubject` or a client-supplied actor, is created only on an actual change (not for a same-status no-op), and is not exposed by any public query. The Step 10.5 activity timeline will consume it; existing pre-10.4 Leads simply begin accumulating events on their next change (no fabricated history).
_Avoid_: Backfilled `null → new` events, client-supplied actor, authSubject storage, public exposure, event on same-status no-op, cross-target (Professional event pointing at a Company)

**Lead Note**:
A private, plain-text note (`leadNotes`) attached to one Lead by an authorized CRM member. It supports full CRUD; actor and timestamps are server-owned, and edit/delete use the note's own `updatedAt` as an optimistic-concurrency token independent of `leads.updatedAt`. Deleting a note removes its content entirely — the retained `note_deleted` activity keeps no text. Company Notes remain Company CRM data across reassignment; a currently assigned active Sales member may manage them, while Staff and Admin-without-membership may not. It is never exposed publicly and never rendered as HTML/Markdown.
_Avoid_: Editing the Lead contact snapshot, mutating `leads.updatedAt` on note change, retaining deleted note content, exposing `createdByCountryUserId`/`authSubject`, HTML/rich-text notes, Staff or Admin-without-membership access

**Lead Follow-up**:
A private scheduled follow-up (`leadFollowUps`) on one Lead; a Lead may have several. Lifecycle is `scheduled → completed | cancelled` (terminal), with a future `dueAt`, optional description, and server-owned `completedAt`/`cancelledAt`. Overdue is a **derived** presentation state (`scheduled && dueAt < now`), never a stored status. Reschedule/complete/cancel use the follow-up's own version token. It delivers no reminder or notification in this phase.
_Avoid_: Stored `overdue` status, reminder/notification delivery, reopening terminal follow-ups, mutating `leads.updatedAt`, client-set completion timestamps, calendar integration

**Lead Activity Event**:
A private, append-only CRM activity record (`leadActivityEvents`) written atomically with a note, follow-up, or Company assignment change (`note_created|updated|deleted`, `follow_up_scheduled|rescheduled|completed|cancelled`, `lead_assigned|reassigned|unassigned`), storing the discriminated target, server actor, and `createdAt`. Assignment events store only minimum member references and are presented as safe display name + role. The Activity timeline merges two separately paginated sources in the UI — these events and Step 10.4 `leadStatusEvents` — plus a synthetic "Lead received" event, newest-first; actor is presented as "you"/"workspace member", never an ID.
_Avoid_: One combined `.paginate()` across sources, `.collect()` on a growing table, storing deleted note content, exposing actor IDs/`authSubject`, public access, duplicated status events

**Company Lead Assignment**:
The single current operational owner of one Company Lead, stored separately in `companyLeadAssignments`. An active Company owner/manager may assign, reassign, or unassign an active owner, manager, or Sales membership from the same Company. Assignment grants an active Sales member CRM access only to that exact Lead; it never creates membership, grants Staff access, or changes Professional CRM. Its concurrency token is independent from both Lead status and Notes/Follow-ups, and each real transition writes one Company-only Lead Activity Event atomically.
_Avoid_: `assignedMemberId` on Lead, client-supplied actor/role/timestamps, cross-Company member, inactive or Staff assignee, Admin fallback, Company-wide read then client filtering, assignment-driven membership

**Admin Lead Oversight**:
The dedicated read-only Morocco administration view at `/{locale}/espace/admin/leads`, protected by the narrow `admin.leads.review` permission. It exposes only Lead operational metadata and contact-channel presence; Provider CRM contact values, messages, Notes, Follow-ups, assignee identities, requester identity, authorization data, Claims, Verification data, and anti-abuse records remain private and unavailable through this surface. Administrative oversight never grants Provider CRM membership or mutation authority.
_Avoid_: Global Provider CRM, raw Lead contact values, assignee identity, Admin mutation fallback, public analytics, client-side authorization

**Admin Analytics**:
The Morocco-only, read-only aggregate view of current platform counts and fixed-range creation series, protected by the exact `admin.analytics.read` permission. It contains no record-level Provider, Lead, Claim, Verification, account, or authentication data and grants no Provider CRM authority.
_Avoid_: Role-label authorization, cross-country reporting, raw-record export, browser-side table counting, analytics as CRM access

**Admin Provider Management**:
The Morocco Administrative Workspace inventory of Professional and Company listings at `/{locale}/espace/admin/professionnels` and `/{locale}/espace/admin/entreprises`, protected by `admin.providers.review`. It exposes allowlisted directory metadata, publication state, verification summary, and public contacts so an administrator can inspect who the listings are without entering a Provider Workspace. It is not Provider membership, not CRM, not Claims evidence, and not Verification evidence. Publication remains a separate `professionals.publish` / `companies.publish` capability.
_Avoid_: Admin as Provider Member, raw document return, public DTO reuse, CRM Notes/Follow-ups, membership identities, city inferred from Service Area

**Editorial Content**:
The stable, language-neutral Morocco Guide identity with one Public Slug and one
role (`pillar`, `cluster`, or `standalone`). Localized title/body/SEO/lifecycle
never live on this structural record. A Cluster has exactly one real Pillar; a
Pillar and Standalone Guide have no parent.
_Avoid_: Separate Pillar/Cluster databases, locale-specific slugs, translated columns on the structural record, fabricated Pillar parents

**Editorial Content Locale**:
One FR, AR, or EN version of Editorial Content with independent
`draft|in_review|published|archived` lifecycle and `index|noindex` search
visibility. Public reads require the requested locale itself to be published;
there is no fallback.
_Avoid_: French fallback for missing EN, published-equals-indexable assumption, arbitrary HTML/MDX, shared cross-locale status

**Editorial Contributor**:
An explicit public editorial Author or optional Reviewer attached to one
localized content version. Editorial approval is not medical review, and a
Country User is not automatically an Author or Reviewer.
_Avoid_: Inferred credentials, Admin-as-reviewer, authSubject in public data, automatic “medically reviewed” claims

**Editorial Entity Relation**:
A typed, indexed relationship from Editorial Content to one real Morocco
directory taxonomy/geography entity with minimal `primary|related` meaning.
The target ID is validated against its expected table and a deterministic
type/slug key supports bounded reverse lookup.
_Avoid_: Raw URL as canonical relationship, untyped ID strings, full-table reverse scans, cross-country targets

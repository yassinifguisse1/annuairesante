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

**Account Identity**:
The single Convex Auth user behind one Country User. One verified email address belongs to at most one Account Identity: every Sign-in Method that proves that address with an emailed code is attached to it. An unverified address is never used to attach anything.
_Avoid_: One account per sign-in method, linking by an unverified email, email as an authorization input

**Sign-in Method**:
A way into an Account Identity: an email and password (Password provider) or an emailed one-time code (email-code provider). Password sign-up, and sign-in to a password account whose email was never confirmed, first send a confirmation code; no session exists until the code is entered. A forgotten password is reset with an emailed code, which ends the identity's other sessions. When a code proves an address that already belongs to an Account Identity with a Country User, the new Sign-in Method is attached to that identity instead of opening a second, empty account.
_Avoid_: Separate email-code identity, password sign-up without email confirmation, reset links carrying the password

**Verified Email**:
An email address proven by an emailed code for the current Account Identity, with every Sign-in Method of that identity having proven the same address. Invitations (Company, Professional, administrative) require it. A password account created before confirmation was required is not verified until its owner enters a code, and is never linked to another identity by email alone.
_Avoid_: Trusting a typed email, password-only proof, linking legacy unverified password accounts

**Provider Member**:
An active Country User with one or more entity-scoped Professional Member or Company Member relationships. A Provider Member may manage Professionals and Companies simultaneously. An account with effective administrative access cannot be a Provider Member.
_Avoid_: Global professional/company user role, exclusive provider type, inferred admin access

**Professional Profile**:
The public page and source-of-truth record for one healthcare professional inside a Country Application. Its Canonical URL is `/{locale}/professionnel/{slug}` and does not include city or specialty. A Professional is not a Country User, Profession, Specialty, Service, Company, Author, or CRM contact. An authenticated Country User may create their own draft Professional and owner membership atomically; administrator create remains available for operators. Unclaimed profiles with zero members stay valid.
_Avoid_: City-scoped profile URL, specialty-prefixed profile URL, authenticated user equals Professional, countryUsers.type = professional

**Professional Member**:
An authenticated Country User allowed to manage one Professional profile (`owner`, `manager`, `secretary`, or `editor`) with entity-scoped role presets and customizable granular permissions (`listing.edit`, `listing.submit`, `affiliations.manage`, `leads.manage`, `team.view`, `team.manage`). Membership is N:M and entity-scoped. A Professional owner is not a platform owner. Members cannot publish or verify themselves; verification requests, identity evidence, listing lifecycle controls (unpublish/archive/delete draft), owner management, and granting `team.manage` remain strictly Owner-only. Active members with `team.view` see the Professional's private team roster; Owners and delegated members with `team.manage` see member email addresses, invite teammates through a Professional Invitation, update non-owner roles/permissions/status, and remove non-owner members. Any member may leave, except the last active Owner. Removing or leaving archives the membership rather than deleting it; a later invitation reactivates the same membership.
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
An active, entity-scoped N:M relationship allowing one Country User to act as `owner`, `manager`, `sales`, or `staff` for one Company with customizable granular permissions (`listing.edit`, `listing.submit`, `affiliations.manage`, `leads.manage`, `leads.assigned`, `team.view`, `team.manage`). Company owner is not Platform owner. Role presets preserve default boundaries (Owners hold full access; Managers hold listing, affiliation, full lead, and read-only team access; Sales holds assigned-lead access; Staff defaults to no workspace permissions unless customized by an Owner). Staff is no longer offered when inviting; existing Staff memberships remain valid. A member may instead hold a Custom Company Role, which alone decides their permissions. Verification, unpublish/archive/delete draft, Owner management, and granting `team.manage` remain strictly Owner-only. Members cannot publish, verify, grant platform permissions, or act on another Company. Members with `listing.edit` may create a new Branch plus a new Physical Location through a domain-scoped operation without receiving `geography.manage`.
_Avoid_: `countryUsers.companyId`, Country-level `company_owner` as entity ownership, self-assignment

**Custom Company Role**:
A named permission set that the Owners of one Company define for their own team, such as "Receptionist". Only an active Owner creates, renames, edits, or deletes one; its name is unique in the Company and never a built-in role label, and it holds at least one permission. Delegated `team.manage` members may assign one unless it contains `team.manage`. A member or Company Invitation using one is stored as `staff` plus the role's permissions and a reference to it, so access always follows the permissions and never an Owner-only authority; per-member overrides do not apply. Editing the permissions updates every current member and pending invitation at once. It cannot be deleted while an active or suspended member or a pending unexpired invitation uses it; removed members and dead invitations simply lose the reference.
_Avoid_: Platform or country-wide roles, sharing a role between Companies, Custom Professional Roles, checking a custom role by name or treating its members as plain Staff

**Company Category Link**:
The normalized assignment of a canonical Company Category to a Company. A Company may have several active categories and at most one active primary category.
_Avoid_: Free-text category on Company, Company Category equals Service

**Company Service**:
The normalized assignment of a canonical Service to a Company. In V1 it is Company-level capability, independent from Service Areas and Branches. A Company may also list Custom Services: short labels of its own for services the catalogue lacks. They appear on its Company Profile but are not canonical Services, so they never feed service pages or filters.
_Avoid_: Service label arrays, nullable branchId, Service-specific coverage

**Company Equipment**:
The normalized assignment of an Equipment Type to a Company together with typed sale, rental, delivery, installation, and maintenance capabilities. At least one capability is required. Equipment Type says what the equipment is; Company Equipment says how one Company offers it. A Company may offer several items of the same Equipment Type, and may present each one as a product with its own name, brand, description, photos, and indicative sale or rental price. All of these are optional. Equipment missing from the catalogue has no Equipment Type and must have a name; it has its own Company Product Page but never appears on a Medical Equipment Page. It is managed from its own workspace page, not among the listing details.
_Avoid_: Stock, SKU, cart, online payment, capabilities on Equipment Type, nullable branchId

**Company Product Page**:
The public page of one Company Equipment item of a published Company, at `/{locale}/entreprise/{companySlug}/materiel/{productSlug}`. Its slug is set when the item is created and does not change when it is renamed. Visitors contact the Company from it; nothing is ordered or paid on the platform. It is indexable only once the Company gave it a name or a description.
_Avoid_: Medical Equipment Page, checkout, indexing an item that only repeats its Equipment Type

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
A public discovery page for one equipment type, optionally combined with a city, that lists companies offering that equipment. It may show products of several Companies and links to their Company Product Pages, but it is not one itself.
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

**Directory Catalog Management**:
The Administrative Workspace capability for maintaining Geography and Taxonomy records, their localized labels, and their relationships. Canonical identities, Public Slugs, and existing references survive edits, and referenced records remain protected when changing availability.
_Avoid_: Hard deletion, replacing an entity to rename it, rewriting published URL paths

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
The public trust state of a profile: `unverified`, `identity_verified`, and a type-specific verified state (`professional_verified` or `company_verified`). Only that type-specific verified state may show a public “Vérifié” badge. Providers cannot raise it.
It covers the identity facts that were reviewed, so a **verification-sensitive identity edit** lowers it automatically in the same transaction and records an `identity_edit` verification event with the acting account: changing the display name drops any verified level to `unverified` (identity verification checks the document against the public name); changing the primary Profession (Professional) or primary Company Category (Company) drops the type-specific level to `identity_verified` (an `identity_verified` listing keeps its level). This applies to administrator edits too. Every other edit stays live and keeps the status. The provider is warned before saving such an edit.
_Avoid_: Premium equals verified, sponsored equals verified, public verification documents, self-verification, renaming a verified listing without losing the badge

**Profile Image**:
The one public photo of a Professional or logo of a Company, stored in the Country Application's own file storage (JPEG, PNG or WebP; size and pixel limits; SVG refused). Owners, managers and administrators may set, replace or remove it; replacing or removing deletes the old file, and administrator removals appear in the listing history. It is presentation, not an identity fact: changing it never changes the Verification Status. Listings without one show a monogram of their initials. It is edited in the Practical details section.
_Avoid_: Avatar URL from another host, gallery, identity document, image change that drops verification

**Opening Hours**:
A weekly schedule where each day is closed, open 24 hours, or up to four non-overlapping time ranges in minutes from local midnight, with an optional note in French, Arabic and English. A listing holds default hours; a Professional Location or a Company Branch may hold its own, which replace the default for that place. Times are local to the Country Configuration's time zone; a range never crosses midnight. Edits are public at once and never change the Verification Status. The weekly schedule sits under `weekly` so dated exceptions (holidays) can be added beside it later.
_Avoid_: Server-rendered open/closed guess, ranges past midnight, hours in UTC, per-day free text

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
The authenticated Morocco area under `/{locale}/espace` where every active Country User has an account home and may manage the Professional and Company memberships they already have. Zero memberships is a valid long-term Authenticated Visitor state. It includes private Provider CRM routes for those memberships. Private routes are `noindex, nofollow`.
_Avoid_: SaaS admin template, countryUsers.type, merging Professional and Company into one providers table

**Account Workspace**:
The universal authenticated account hub at `/{locale}/espace`. It renders one personal dashboard for every authenticated account and always shows a personal account section (name, account email, account settings). Professional and Company activities come only from active entity memberships. An account with effective administrative access does not use it and is sent to the Administrative Workspace. An Authenticated Visitor with 0 Professional memberships, 0 Company memberships, and 0 admin permissions is a complete, permanent account state that sees an account-ready dashboard, not an "empty" or incomplete one; adding a Provider activity stays optional and Claim remains a separate entry point.
_Avoid_: Stored Admin account type, forcing a Professional/Company choice at registration, empty-account framing for visitors, Provider activities or onboarding for administrators

**Administrative Workspace**:
The separately protected Morocco administration area at `/{locale}/espace/admin`. It is the only signed-in workspace of an account with effective administrative access, including its personal settings at `/{locale}/espace/admin/compte`. Every Administrative Workspace route enforces authorization server-side.
_Avoid_: Client-side role checks, navbar visibility as authorization, platform_owner-only detection

**Administrative Team**:
Morocco Country Users with an administrative role or direct administrative permission. Active Platform Owners manage the team’s delegable roles and permissions in Team & Permissions. They can identify an already registered teammate by the account reference shown in that teammate’s Personal Account Settings. Administrative access and an active Professional or Company membership are mutually exclusive: neither can be granted while the other is held. Clearing the team grants removes administrative access, after which the Country User may hold memberships.
_Avoid_: Global administrative accounts, email lookup as proof of identity, Admin access to private Provider CRM data

**Account Suspension**:
An administrator action, gated by the delegable `accounts.suspend` permission, that sets a Country User to `suspended` with a required reason, and its reverse, reinstatement, with an optional reason. Every change is kept in the account's status history. A suspended account cannot sign in or use an existing session: every authenticated query and mutation refuses it with `ACCOUNT_SUSPENDED`, and public submissions from its session are refused rather than treated as anonymous. Its Professional and Company memberships stay recorded but grant no access until reinstatement. Public listings are unaffected; their publication status is managed separately. Suspension holds across Sign-in Methods: an email-code sign-in for the address of a suspended account is attached to it, and a new identity that could not be attached (an unverified legacy password account) is refused a Country User while a suspended account holds the same email. An administrator cannot suspend their own account, only an account holding `platform.admins.remove` can suspend an administrative account, and the last active Platform Owner or Country administrator cannot be suspended. Accounts are found by account reference, never by email.
_Avoid_: Deleting the account, archiving memberships on suspension, unpublishing listings as a side effect, email lookup

**Personal Account Settings**:
The private preferences area at `/{locale}/espace/compte` for the current Country User’s display name and preferred language. It belongs to the personal account regardless of any optional provider membership. An account with effective administrative access uses the same settings at `/{locale}/espace/admin/compte`; `/connexion` is reserved for authentication.
_Avoid_: Settings on the authentication page, another profile identity, provider membership required for preferences

**Default Authenticated Destination**:
The capability-aware destination after sign-in or when a signed-in user opens the sign-in page. An account with effective administrative access opens `/{locale}/espace/admin`. Other accounts open `/{locale}/espace`. An authorized explicit `returnTo` takes precedence, but an administrative account is never sent to an account or Provider Workspace route.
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

**Owner listing control**:
The active `owner` of a Professional or Company (not managers, and not administrators through this path) may unpublish a published listing (it returns to `draft` and can be resubmitted), archive it (terminal and read-only; there is no un-archive), or delete a draft created by mistake. Deletion is a hard delete of the listing and every row it owns, and is refused once the listing was ever published or when Leads or public Listing Requests reference it. Each status change records a status event marked as a provider action.
_Avoid_: Manager unpublish, self-publish, deleting a listing with history, provider un-archive

**Change request**:
An administrator decision that returns a listing awaiting review to `draft` with a required reason. Members of the listing see the latest administrator status reason (change request, unpublish, suspension, archive) on their overview, without the administrator's identity.
_Avoid_: Archiving as rejection, silent rejection, exposing the reviewing administrator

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
A private customer request directed at exactly one Provider target, either a Professional or a Company, enforced by a schema-level discriminated union. It carries a contact snapshot preserved as submitted (name, optional email, optional phone, message), typed source attribution with optional context (Service, Equipment Type, City, and the Company Equipment item whose page it was sent from or that the member who added it by hand picked, with the name it had then), an optional authenticated requester reference, and a stable language-neutral CRM status (`new`, `contacted`, `qualified`, `in_progress`, `won`, `lost`, defaulting to `new`). Lead contact data stays out of public projections, sitemaps, metadata, JSON-LD, and discovery queries. Active Owners and Managers can manage Leads for their exact Provider. Active Company Sales members can manage Company Leads assigned to their membership.
_Avoid_: Both-target or target-less Lead, `providerId` string foreign key, email as account identity, storing `authSubject` on the Lead, Admin-capability bypass of membership, SKU/price/stock/inventory, public Lead exposure

**Admin Lead Oversight**:
Read-only Administrative Workspace reporting on enquiry volume, Provider activity, and CRM outcomes from privacy-safe Lead fields. City filters use recorded enquiry attribution, and a Lead still marked New 24 hours after receipt counts as unattended.
_Avoid_: Global Provider CRM, customer identity or contact details, enquiry text, internal notes, follow-up descriptions

**Public Lead Submission**:
The Step 10.2 write path by which an anonymous or authenticated Visitor creates a Lead for a **published** Professional or Company through the public `leads/mutations:submitPublicLead` mutation. The target is addressed by public slug and re-resolved server-side (published-only; unpublished/unknown targets return a uniform "not available"). Required: a name, a message, and at least one contact channel (email or phone), all server-validated. The authenticated requester is resolved from trusted server session (never a client-supplied id); anonymous stays absent; `status` is always server-set to `new`. It is protected by a honeypot, a client submission token for idempotency (a repeat is a no-op), and fixed-window rate limits keyed by account and by target (non-PII keys in a separate `leadRateLimits` table). It returns only a minimal receipt (`{ status: "received" }`), grants no Lead read/list/enumeration ability, and never places Lead PII in URLs, logs, metadata, or public projections.
_Avoid_: Client-set status/requester/timestamps, trusting a client `requesterCountryUserId`, submitting to unpublished targets, returning the private Lead, rendering the message as HTML, raw-IP storage, indexable submission endpoints

**Provider Lead Inbox**:
The private list of Leads addressed to one Provider, with search, status filters, and access to Lead Detail. Company Leads can be narrowed to equipment requests (they name an Equipment Type or came from an equipment page) or to the others. Company Owners and Managers can filter by All Leads, My Leads, or Unassigned. Company Sales members see My Leads. Professional and Company inboxes stay isolated even when one Country User manages both.
_Avoid_: Global Lead inbox, public CRM, Admin fallback, Staff access, mixed-Provider feed

**Provider Lead Pipeline**:
The private board that groups a single Provider's Leads by their current status. The Inbox, Pipeline, and Lead Detail all read the same Lead records. A status change records the previous and next status, the acting Country User, and the server time in a private Lead history entry.
_Avoid_: Separate Pipeline records, Admin fallback, client-supplied actor or timestamp

**Company Team**:
The private roster of current (active and suspended) memberships in one Company. Active members with `team.view` can view the roster; Owners and delegated `team.manage` members see member email addresses, invite non-owner members, edit roles, permissions, and status, and remove non-owner members (only Owners can manage Owners or grant `team.manage`). Any member may leave, always preserving at least one active Owner. A removed or departed membership is archived, not deleted, so Lead assignments that reference it stay visible as inactive; it no longer counts toward the team limit, and a new Company Invitation for that address reactivates it. Owner, Manager, Sales, and Staff are the built-in Company membership roles; Owners may add Custom Company Roles. Wherever a member's role is shown, a Custom Company Role shows its own name.
_Avoid_: Global account roles, access through Admin capability, invitations based on unverified email

**Company Invitation**:
An Owner's (or delegated `team.manage` member's) expiring invitation for a specific email address to join one Company as Manager or Sales with chosen permissions, or with a Custom Company Role (Staff is no longer offered; older Staff invitations stay acceptable). Sent by email when Resend is configured, or issued as a secure one-time copyable invite link (`link_only`) when email delivery is unavailable. Accepting the invitation through a verified email session for that address creates the Company membership with the invited role and permissions; a Custom Company Role grants what it allows at that moment. Resending or generating a new link replaces the token, and pending invitations can be revoked.
_Avoid_: Global role grants, membership before acceptance, linking a verified identity to a password account by email alone

**Professional Invitation**:
A Professional Owner's (or delegated `team.manage` member's) expiring invitation for a specific email address to join one Professional listing as a Manager, Secretary / Assistant, or Listing Editor with chosen permissions. It follows the Company Invitation rules: a secret link token carried in the URL fragment with only its digest stored, a seven-day expiry, rate limits, delivery status (including a one-time copyable `link_only` fallback when email delivery is unavailable), resend/new-link and revoke, and acceptance only through a session whose every sign-in method has verified exactly the invited address. Administrative accounts cannot accept it.
_Avoid_: Admin-only Professional membership changes as the provider path, membership before acceptance, sharing one invitation record across Professionals and Companies

**Company Lead Assignment**:
An optional reference on a Company Lead to a membership of that Company. Owners and Managers can set, replace, or clear the assignment in Lead Detail using the eligible roster of active members with Lead access: Owners, Managers, Sales, and anyone whose permissions include `leads.manage` or `leads.assigned`. The Inbox, Pipeline, and Lead Detail show the same assignment. Sales access requires both an active membership and a current assignment to that membership. An assignment to an ineligible member stays visible as inactive until an Owner or Manager reassigns or clears it.
_Avoid_: Professional Lead assignment, cross-Company assignment, assigning members without Lead permissions

**Managed Listing**:
A published Professional or Company with at least one active Owner, Manager, or other membership holding `leads.manage`, held by an active (not suspended) Country User. Only a Managed Listing offers the Lead form and accepts a Public Lead Submission (`LEAD_TARGET_UNMANAGED` otherwise); an unmanaged listing shows its public phone and WhatsApp, a "not managed yet" note and the claim invitation instead.
_Avoid_: Leads nobody can read, counting members who only see assigned Leads or none (Sales or Staff presets) as managing, counting suspended accounts or archived memberships

**Provider Notification**:
A transactional email to a Country User about their listing: a new Lead (to active Owners and Managers, plus the active assignee of a Company Lead), a Claim or Verification decision, an administrator listing decision (to Owners), or the daily follow-up digest. It names the listing and links to the workspace, and a new Lead about equipment also names that equipment; it never contains Lead contact data or the message, and is never sent for a spam-hidden Lead. It uses the recipient's preferred language, falling back to the Country default, and a stable idempotency key.
_Avoid_: Lead PII in email, emails to suspended accounts or archived members, per-Lead emails to Staff

**Lead Note Ownership**:
Each private Lead note belongs to its author. Only the author edits it; the author, an Owner or a Manager may delete it. Edits and deletions stay in the Lead activity history.
_Avoid_: Editing a teammate's note, Sales deleting notes they did not write

**Lead Retention**:
A Lead and its notes, follow-ups and history are deleted automatically `leadRetentionMonths` (Country Configuration; 24 for Morocco) after its last activity, by a bounded daily job.
_Avoid_: Keeping Leads indefinitely, unbounded deletion scans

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

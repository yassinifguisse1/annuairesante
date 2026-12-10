# Listing data quality

`/espace/admin/qualite` lists Professionals and Companies with data problems,
each row linking to the admin editor section that fixes it. Administrators see
the listing types they can manage (`professionals.manage`, `companies.manage`).
The overview dashboard shows capped counts (100+).

| Problem | Rule |
| --- | --- |
| No primary profession or category | No active primary profession / company category link |
| No city or service area | No active service area, practice location or branch |
| No contact method | No active contact method |
| No description | No biography / description in any language |
| Possible duplicates | Another listing of the same type with the same normalized name (case, accents, punctuation and titles ignored) in the same city |
| Published but incomplete | Published and missing a primary taxonomy, a location or a contact method |
| No photo or logo | No Profile Image. Recommended, never part of "Published but incomplete" |
| No opening hours | Neither the listing default nor any active practice location / branch has an open day. Recommended, never part of "Published but incomplete" |
| Stale | Published and `updatedAt` older than 30/90/180/365 days (read directly from `by_profile_status_and_updated`) |

Archived listings carry no issues.

## How it stays current

- `listingQualityIssues` holds one row per (listing, problem), indexed by
  problem and type. `listingNameKeys` holds one normalized-name row per
  listing and city, indexed for duplicate lookups.
- Listing modules (`professionals/*`, `companies/*`, `claims`, `verification`,
  `listingImports`) build mutations with
  `convex/listingQuality/trackedMutation.ts`. It observes writes to listing
  tables and schedules `listingQuality/refresh:refreshListingQuality` once per
  touched listing after the mutation succeeds.
- Listings written before this existed, or by seeds and internal scripts, are
  covered by the backfill. Run once per deployment after release:

  ```bash
  npx convex run listingQuality/refresh:backfillListingQuality '{}'
  ```

  It pages through Professionals then Companies (50 per transaction) and
  reschedules itself until done. It is safe to re-run.

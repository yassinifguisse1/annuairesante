# Guides content access patterns

This note records the future Morocco Country Application read paths. It does not define or deploy a Convex schema.

## Public reads

- Published article by locale and stable slug.
- Published articles ordered by publication date, paginated with a cursor.
- Published articles by category and publication date, paginated with a cursor.
- Published articles by author and publication date, paginated with a cursor.
- Published articles related to a Professional Profile or Company Profile.
- Author by locale and stable slug.
- Count of published articles for an author before exposing an indexable author page.

## Future indexes

The future app-local Convex model should support compound indexes equivalent to:

- `articles.by_locale_status_published_at`
- `articles.by_locale_status_category_published_at`
- `articles.by_locale_status_author_published_at`
- `articles.by_locale_slug`
- `articleEntityLinks.by_entity_kind_and_id`
- `authors.by_locale_slug`

Public listing functions should use `withIndex(...).order("desc").paginate(...)`. They must not use an unbounded `.collect()` or a `.filter()` as a substitute for an indexed predicate. Only `published` articles may be returned by public functions. Editorial workflow mutations and schema deployment remain outside this feature.

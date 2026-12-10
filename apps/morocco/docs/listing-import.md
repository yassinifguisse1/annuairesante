# Bulk import of Professionals and Companies (CSV)

Administrators create many **draft** listings at once from
`/espace/admin/import` (also linked as **Import from CSV** on the
Professionals and Companies admin pages).

- Professionals need the `professionals.manage` permission; Companies need
  `companies.manage`.
- Imported listings are always drafts with **no members**. Publishing, claims
  and verification follow the usual flows.
- Samples: [`listing-import/professionals-sample.csv`](listing-import/professionals-sample.csv),
  [`listing-import/companies-sample.csv`](listing-import/companies-sample.csv).
  The page also offers a header-only template.

## File format

- CSV, UTF-8, header row first. `,` or `;` separators (the separator is
  detected from the header). Quoted fields may contain separators, quotes
  (`""`) and line breaks.
- Header names are case-insensitive; spaces and hyphens count as `_`.
  Columns may be in any order; unknown columns are ignored.
- At most **500 data rows** and **1 MB** per file.

### Professional columns

| Column | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Public URL name: lowercase letters, digits, hyphens. Must be unused. |
| `display_name` | yes | Up to 160 characters. |
| `first_name`, `last_name` | no | |
| `profession` | yes | Active profession slug, e.g. `medecin`. Becomes the primary profession. |
| `specialty` | no | Active specialty slug linked to the profession, e.g. `cardiologue`. |
| `city` | yes | Active city slug, e.g. `casablanca`. Becomes a city-level service area. |
| `phone`, `whatsapp` | no | See phone rules below. |
| `email` | no | Public contact email. |
| `website` | no | `http://` or `https://` only, no credentials. |
| `headline_fr` | no | Up to 240 characters. |
| `bio_fr` | no | Up to 8,000 characters. |

### Company columns

Same as above without `first_name`, `last_name`, `profession`, `specialty`
and `bio_fr`, plus:

| Column | Required | Notes |
| --- | --- | --- |
| `category` | yes | Active company category slug, e.g. `materiel-medical`. Becomes the primary category. |
| `description_fr` | no | Up to 8,000 characters. |

### Phone rules

Numbers are normalized to E.164 with the Country Configuration's
`phonePrefix` (`+212` for Morocco). Spaces, dots, dashes and parentheses are
ignored; a national number starting with `0` takes the prefix (`0522 12 34 56`
→ `+212522123456`) and `00` becomes `+`. Numbers that are not valid E.164, or
that belong to another country, are errors.

## Dry run and commit

Choosing a file runs a read-only dry run that reports, per row:

| Problem | Severity |
| --- | --- |
| Missing required value, value too long, bad slug/phone/email/website format | error |
| Slug repeated earlier in the file | error |
| Slug already used by a listing | error |
| Unknown or inactive profession, specialty, category or city; specialty not linked to the profession | error |
| Same normalized name and city as an earlier row | warning |
| Likely duplicate: an existing listing with the same normalized name (case, accents, punctuation and titles such as "Dr" ignored) in the same city | warning |

Confirming the import sends the rows in chunks of at most 100. Each chunk is
**re-validated on the server**; rows with errors are recorded as skipped, valid
rows (including rows with warnings) are created. Every import keeps a batch
record (actor, file name, counts) and a per-row outcome, listed under **Past
imports** on the page.

The likely-duplicate check uses the listing name search index (top 8 matches)
and then the candidate's city service areas and locations, so it never scans a
whole table.

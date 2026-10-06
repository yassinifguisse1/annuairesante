# Morocco Company fixture audit

Audited source: `apps/morocco/config/companies.ts` and its directory/home/route
projections. This audit controls migration eligibility only; it does not assert
that a similarly named real-world business does or does not exist.

| Current Company            | Source                | Classification | Eligible for Convex migration? | Reason                                                                                                                                            |
| -------------------------- | --------------------- | -------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atlas Médical              | `config/companies.ts` | Demo           | No                             | Placeholder `example.com` website, patterned phone/address, invented services and capabilities, and unsupported `company_verified` claim.         |
| OxyCare Maroc              | `config/companies.ts` | Demo           | No                             | Placeholder `example.com` website, patterned phone/address, invented equipment/brands and capabilities, and unsupported `company_verified` claim. |
| Santé Confort              | `config/companies.ts` | Demo           | No                             | Patterned phone/address, invented rental catalog and opening hours, and unsupported identity-verification assertion.                              |
| Assistance Médicale Agadir | `config/companies.ts` | Demo           | No                             | Patterned phone/address, invented service coverage and opening hours, and unsupported `company_verified` claim.                                   |
| Ambulances Casa Urgence    | `config/companies.ts` | Demo           | No                             | Patterned phone/address, invented transport coverage and opening hours, and unsupported `company_verified` claim.                                 |

No reviewed real/public Company record was found. Therefore Step 5 creates no
Company seed or import and does not migrate the public frontend away from these
fixtures. Fake verification, addresses, phones, availability, brands, ratings,
reviews, prices, certifications, and other unsupported claims must not enter the
production source-of-truth database.

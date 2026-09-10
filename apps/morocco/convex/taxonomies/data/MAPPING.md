# Reviewed Morocco taxonomy mapping

The source of truth for this initial seed is the existing Morocco public UI and
its reviewed French, Arabic, and English content. Every row below has complete
FR/AR/EN coverage and is seeded. No provider fixture is imported. Public slugs
stay in their current French form.

## Reviewed English labels

| FR label | EN label |
|---|---|
| Médecin | Doctor |
| Infirmier | Nurse |
| Kinésithérapeute | Physiotherapist |
| Auxiliaire de vie (profession) | Home Care Assistant |
| Cardiologie | Cardiology |
| Médecine générale | General Medicine |
| Rééducation | Rehabilitation |
| Rééducation sportive | Sports Rehabilitation |
| Soins | Care |
| Assistance | Assistance |
| Accompagnement | Support |
| Transport | Transport |
| Infirmier à domicile | Home Nursing |
| Kinésithérapie à domicile | Home Physiotherapy |
| Rééducation à domicile | Home Rehabilitation |
| Aide aux personnes âgées | Elderly Care |
| Assistance aux malades | Patient Assistance |
| Accompagnement post-opératoire | Post-operative Support |
| Assistance aux personnes en situation de handicap | Disability Assistance |
| Auxiliaire de vie (service) | Home Care Assistance |
| Assistance de nuit | Overnight Assistance |
| Transport de patients | Patient Transport |
| Ambulance privée | Private Ambulance |
| Matériel médical | Medical Equipment |
| Location de matériel | Medical Equipment Rental |
| Oxygène & respiration (company) | Oxygen & Respiratory Equipment |
| Soins à domicile | Home Care |
| Ambulance & transport | Ambulance & Medical Transport |
| Cliniques & centres | Clinics & Health Centers |
| Mobilité | Mobility |
| Alitement & confort | Bed Care & Comfort |
| Oxygène & respiration (equipment) | Oxygen & Respiratory |
| Cabinet & rééducation | Clinic & Rehabilitation |
| Lit médicalisé | Hospital Bed |
| Fauteuil roulant | Wheelchair |
| Déambulateur | Walker |
| Béquilles & cannes | Crutches & Canes |
| Matelas anti-escarres | Pressure Relief Mattress |
| Lève-personne | Patient Lift |
| Concentrateur d’oxygène | Oxygen Concentrator |
| Bouteille d’oxygène | Oxygen Cylinder |
| CPAP | CPAP |
| BIPAP | BiPAP |
| Nébuliseur | Nebulizer |
| Oxymètre | Pulse Oximeter |
| Mobilier médical | Medical Furniture |
| Matériel de rééducation | Rehabilitation Equipment |

## Professionals

| Existing UI value | Canonical family | Proposed key | Existing/public slug | FR label | AR available | Seed status |
|---|---|---|---|---|---|---|
| Médecins | Profession | `doctor` | `medecin` | Médecin | Yes | Seeded |
| Infirmier | Profession | `nurse` | `infirmier` | Infirmier | Yes | Seeded |
| Kinésithérapeute | Profession | `physiotherapist` | `kinesitherapeute` | Kinésithérapeute | Yes | Seeded |
| Auxiliaire de vie | Profession | `life-assistant` | `auxiliaire-de-vie` | Auxiliaire de vie | Yes | Seeded |
| Cardiologue | Specialty | `cardiology` | `cardiologue` | Cardiologie | Yes | Seeded |
| Médecin généraliste | Specialty | `general-medicine` | `medecin-generaliste` | Médecine générale | Yes | Seeded |
| Rééducation | Specialty | `rehabilitation` | `reeducation` | Rééducation | Yes | Seeded |
| Rééducation sportive | Specialty | `sports-rehabilitation` | `reeducation-sportive` | Rééducation sportive | Yes | Seeded |

The reviewed relationships are Doctor → Cardiology, Doctor → General Medicine,
Physiotherapist → Rehabilitation, and Physiotherapist → Sports Rehabilitation.
No Nursing → Home Care or Life Assistant → Home Assistance specialty link is
created because those reviewed concepts describe services.

## Services

| Existing UI value | Canonical family | Proposed key | Existing/public slug | FR label | AR available | Seed status |
|---|---|---|---|---|---|---|
| care group | Service Category | `care` | `soins` | Soins | Yes | Seeded |
| rehab group | Service Category | `rehabilitation` | `reeducation` | Rééducation | Yes | Seeded |
| assistance group | Service Category | `assistance` | `assistance` | Assistance | Yes | Seeded |
| accompaniment group | Service Category | `accompaniment` | `accompagnement` | Accompagnement | Yes | Seeded |
| transport group | Service Category | `transport` | `transport` | Transport | Yes | Seeded |
| Infirmier à domicile | Service | `home-nursing` | `infirmier-a-domicile` | Infirmier à domicile | Yes | Seeded |
| Kinésithérapie à domicile | Service | `home-physiotherapy` | `kinesitherapie-a-domicile` | Kinésithérapie à domicile | Yes | Seeded |
| Rééducation à domicile | Service | `home-rehabilitation` | `reeducation-a-domicile` | Rééducation à domicile | Yes | Seeded |
| Aide aux personnes âgées | Service | `elderly-assistance` | `aide-personnes-agees` | Aide aux personnes âgées | Yes | Seeded |
| Assistance aux malades | Service | `patient-assistance` | `assistance-malades` | Assistance aux malades | Yes | Seeded |
| Accompagnement post-opératoire | Service | `post-operative-accompaniment` | `accompagnement-post-operatoire` | Accompagnement post-opératoire | Yes | Seeded |
| Assistance aux personnes en situation de handicap | Service | `disability-assistance` | `assistance-handicap` | Assistance aux personnes en situation de handicap | Yes | Seeded |
| Auxiliaire de vie | Service | `life-assistance` | `auxiliaire-de-vie` | Auxiliaire de vie | Yes | Seeded |
| Assistance de nuit | Service | `night-assistance` | `assistance-nuit` | Assistance de nuit | Yes | Seeded |
| Transport de patients | Service | `patient-transport` | `transport-patients` | Transport de patients | Yes | Seeded |
| Ambulance privée | Service | `private-ambulance` | `ambulance-privee` | Ambulance privée | Yes | Seeded |

## Companies

| Existing UI value | Canonical family | Proposed key | Existing/public slug | FR label | AR available | Seed status |
|---|---|---|---|---|---|---|
| Matériel médical | Company Category | `medical-equipment` | `materiel-medical` | Matériel médical | Yes | Seeded |
| Location de matériel | Company Category | `equipment-rental` | `location-materiel` | Location de matériel | Yes | Seeded |
| Oxygène & respiration | Company Category | `oxygen-respiratory` | `oxygene-respiration` | Oxygène & respiration | Yes | Seeded |
| Soins à domicile | Company Category | `home-care` | `soins-domicile` | Soins à domicile | Yes | Seeded |
| Ambulance & transport | Company Category | `ambulance-medical-transport` | `ambulance-transport` | Ambulance & transport | Yes | Seeded |
| Cliniques & centres | Company Category | `clinics-health-centers` | `cliniques-centres` | Cliniques & centres | Yes | Seeded |

## Equipment

| Existing UI value | Canonical family | Proposed key | Existing/public slug | FR label | AR available | Seed status |
|---|---|---|---|---|---|---|
| mobility group | Equipment Category | `mobility` | `mobilite` | Mobilité | Yes | Seeded |
| rest group | Equipment Category | `bed-rest-comfort` | `alitement-confort` | Alitement & confort | Yes | Seeded |
| respiratory group | Equipment Category | `respiratory` | `oxygene-respiration` | Oxygène & respiration | Yes | Seeded |
| facility group | Equipment Category | `clinic-rehabilitation` | `cabinet-reeducation` | Cabinet & rééducation | Yes | Seeded |
| Lit médicalisé | Equipment Type | `hospital-bed` | `lit-medicalise` | Lit médicalisé | Yes | Seeded |
| Fauteuil roulant | Equipment Type | `wheelchair` | `fauteuil-roulant` | Fauteuil roulant | Yes | Seeded |
| Déambulateur | Equipment Type | `walker` | `deambulateur` | Déambulateur | Yes | Seeded |
| Béquilles & cannes | Equipment Type | `crutches-canes` | `bequilles-cannes` | Béquilles & cannes | Yes | Seeded |
| Matelas anti-escarres | Equipment Type | `anti-bedsore-mattress` | `matelas-anti-escarres` | Matelas anti-escarres | Yes | Seeded |
| Lève-personne | Equipment Type | `patient-lift` | `leve-personne` | Lève-personne | Yes | Seeded |
| Concentrateur d’oxygène | Equipment Type | `oxygen-concentrator` | `concentrateur-oxygene` | Concentrateur d’oxygène | Yes | Seeded |
| Bouteille d’oxygène | Equipment Type | `oxygen-cylinder` | `bouteille-oxygene` | Bouteille d’oxygène | Yes | Seeded |
| CPAP | Equipment Type | `cpap` | `cpap` | CPAP | Yes | Seeded |
| BIPAP | Equipment Type | `bipap` | `bipap` | BIPAP | Yes | Seeded |
| Nébuliseur | Equipment Type | `nebulizer` | `nebuliseur` | Nébuliseur | Yes | Seeded |
| Oxymètre | Equipment Type | `oximeter` | `oxymetre` | Oxymètre | Yes | Seeded |
| Mobilier médical | Equipment Type | `medical-furniture` | `mobilier-medical` | Mobilier médical | Yes | Seeded |
| Matériel de rééducation | Equipment Type | `rehabilitation-equipment` | `materiel-reeducation` | Matériel de rééducation | Yes | Seeded |

## Deliberately not seeded

- “Soins à domicile” and “Aide à domicile” as specialties: reviewed content
  treats them as services, not specialization domains.
- Individual profile service labels such as dressings or chronic pain: these
  are fixture-level claims and are not yet reviewed as canonical public catalog
  concepts.
- Any additional Moroccan specialty, service, company, or equipment catalog:
  no complete reviewed source exists in this repository.
- Provider relationships, inventories, prices, sale/rental/delivery flags, and
  SEO landing-page records: those belong to later domains.

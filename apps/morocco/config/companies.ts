import { resolveStableSlug } from "@annuaire-sante/seo/slug";

import type { CompanyProfile, LocalizedCompanyCopy } from "@/domain/company";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "../routing/pathnames.ts";

export function companyCategoryPath(categorySlug: string): `/${string}` {
  switch (categorySlug) {
    case "materiel-medical":
    case "location-materiel":
      return pathnames.equipmentHub;
    case "oxygene-respiration":
      return pathnames.equipment("concentrateur-oxygene") as `/${string}`;
    case "soins-domicile":
      return pathnames.homeCareHub;
    default:
      return pathnames.companiesHub;
  }
}

const COMPANY_PROFILES = [
  {
    id: "co_atlas_medical",
    slug: resolveStableSlug({
      publishedSlug: "atlas-medical",
      nextName: "Atlas Médical",
    }),
    name: "Atlas Médical",
    logo: {
      initials: "AM",
      alt: {
        fr: "Logo Atlas Médical",
        ar: "شعار أطلس ميديكال",
        en: "Atlas Médical logo",
      },
    },
    coverImage: {
      src: "/images/companies/atlas-medical-cover.jpg",
        alt: {
        fr: "Showroom Atlas Médical à Casablanca, lits médicalisés et fauteuils roulants",
        ar: "معرض أطلس ميديكال في الدار البيضاء، أسرّة طبية وكراسي متحركة",
        en: "Atlas Médical showroom in Casablanca, hospital beds and wheelchairs",
      },
    },
    verificationStatus: "company_verified",
    primaryCategorySlug: "materiel-medical",
    citySlug: "casablanca",
    phone: "+212522010203",
    website: "https://example.com/atlas-medical",
    socialLinks: [
      { network: "website", url: "https://example.com/atlas-medical" },
    ],
    deliveryAvailable: true,
    installationAvailable: true,
    maintenanceAvailable: true,
    rentalAvailable: false,
    saleAvailable: true,
    homeIntervention: false,
    equipmentSlugs: [
      "lit-medicalise",
      "fauteuil-roulant",
      "deambulateur",
      "bequilles-cannes",
      "matelas-anti-escarres",
      "mobilier-medical",
    ],
    homeCareServiceSlugs: [],
    gallery: [
      {
        src: "/images/companies/atlas-medical-cover.jpg",
        alt: {
          fr: "Espace d’exposition Atlas Médical à Casablanca",
          ar: "فضاء عرض أطلس ميديكال في الدار البيضاء",
          en: "Atlas Médical exhibition space in Casablanca",
        },
      },
    ],
    schemaType: "MedicalBusiness",
    lastUpdated: "2026-08-20",
    translations: {
      fr: {
        shortDescription:
          "Vente et livraison de matériel médical pour les familles et les établissements à Casablanca.",
        description:
          "Atlas Médical accompagne les familles, les soignants et les établissements de santé à Casablanca pour l’achat de lits médicalisés, de fauteuils roulants et de consommables. L’équipe conseille sur le matériel adapté, organise la livraison et peut assurer l’installation et la maintenance.",
        primaryCategory: "Matériel médical",
        categories: ["Matériel médical", "Livraison", "Installation"],
        city: "Casablanca",
        address: "12 boulevard d’Anfa, Casablanca",
        interventionZones: ["Casablanca", "Aïn Chock", "Maarif", "Bouskoura"],
        deliveryZones: ["Casablanca", "Mohammedia", "Bouskoura"],
        services: [
          {
            id: "conseil-materiel",
            name: "Conseil matériel",
            description:
              "Orientation vers le matériel adapté au besoin à domicile ou en établissement.",
          },
          {
            id: "livraison",
            name: "Livraison",
            description:
              "Livraison de matériel médical dans le Grand Casablanca.",
          },
          {
            id: "installation",
            name: "Installation",
            description: "Mise en place des lits et aides à la mobilité.",
          },
        ],
        products: [
          {
            id: "lit-medicalise",
            name: "Lits médicalisés",
            description:
              "Lits électriques et manuels pour le maintien à domicile.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "fauteuil-roulant",
            name: "Fauteuils roulants",
            description:
              "Fauteuils manuels et accompagnateur pour la mobilité quotidienne.",
            href: pathnames.equipment("fauteuil-roulant"),
          },
          {
            id: "consommables",
            name: "Consommables",
            description: "Protections, draps et accessoires de soins courants.",
          },
        ],
        brands: [
          { id: "invacare", name: "Invacare" },
          { id: "drive", name: "Drive DeVilbiss" },
        ],
        openingHours: [
          { id: "week", days: "Lundi – vendredi", hours: "9h00 – 18h00" },
          { id: "saturday", days: "Samedi", hours: "9h00 – 13h00" },
        ],
        seoDescription:
          "Atlas Médical à Casablanca : lits médicalisés, fauteuils roulants et consommables, avec livraison et installation.",
      },
      ar: {
        shortDescription:
          "بيع وتوصيل التجهيزات الطبية للعائلات والمؤسسات في الدار البيضاء.",
        description:
          "ترافق أطلس ميديكال العائلات ومقدّمي الرعاية والمؤسسات الصحية في الدار البيضاء لشراء الأسرّة الطبية والكراسي المتحركة والمستلزمات. يقدّم الفريق استشارة حول المعدات المناسبة وينظّم التوصيل ويمكنه تأمين التركيب والصيانة.",
        primaryCategory: "التجهيزات الطبية",
        categories: ["التجهيزات الطبية", "توصيل", "تركيب"],
        city: "الدار البيضاء",
        address: "12 شارع أنفا، الدار البيضاء",
        interventionZones: ["الدار البيضاء", "عين الشق", "المعاريف", "بوسكورة"],
        deliveryZones: ["الدار البيضاء", "المحمدية", "بوسكورة"],
        services: [
          {
            id: "conseil-materiel",
            name: "استشارة التجهيزات",
            description:
              "توجيه نحو المعدات المناسبة للحاجة في المنزل أو في المؤسسة.",
          },
          {
            id: "livraison",
            name: "توصيل",
            description: "توصيل التجهيزات الطبية في الدار البيضاء الكبرى.",
          },
          {
            id: "installation",
            name: "تركيب",
            description: "تركيب الأسرّة ووسائل المساعدة على الحركة.",
          },
        ],
        products: [
          {
            id: "lit-medicalise",
            name: "أسرّة طبية",
            description: "أسرّة كهربائية ويدوية للبقاء في المنزل.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "fauteuil-roulant",
            name: "كراسي متحركة",
            description: "كراسي يدوية ومرافِقة للحركة اليومية.",
            href: pathnames.equipment("fauteuil-roulant"),
          },
          {
            id: "consommables",
            name: "مستلزمات",
            description: "حماية وأغطية وإكسسوارات رعاية يومية.",
          },
        ],
        brands: [
          { id: "invacare", name: "Invacare" },
          { id: "drive", name: "Drive DeVilbiss" },
        ],
        openingHours: [
          { id: "week", days: "الاثنين – الجمعة", hours: "9:00 – 18:00" },
          { id: "saturday", days: "السبت", hours: "9:00 – 13:00" },
        ],
        seoDescription:
          "أطلس ميديكال في الدار البيضاء: أسرّة طبية وكراسي متحركة ومستلزمات، مع توصيل وتركيب.",
      },
      en: {
        shortDescription:
          "Sale and delivery of medical equipment for families and facilities in Casablanca.",
        description:
          "Atlas Médical supports families, caregivers, and healthcare facilities in Casablanca with the purchase of hospital beds, wheelchairs, and consumables. The team advises on suitable equipment, organizes delivery, and can provide installation and maintenance.",
        primaryCategory: "Medical equipment",
        categories: ["Medical equipment", "Delivery", "Installation"],
        city: "Casablanca",
        address: "12 Boulevard d’Anfa, Casablanca",
        interventionZones: ["Casablanca", "Aïn Chock", "Maarif", "Bouskoura"],
        deliveryZones: ["Casablanca", "Mohammedia", "Bouskoura"],
        services: [
          {
            id: "conseil-materiel",
            name: "Equipment advice",
            description:
              "Guidance toward equipment suited to the need at home or in a facility.",
          },
          {
            id: "livraison",
            name: "Delivery",
            description:
              "Delivery of medical equipment in Greater Casablanca.",
          },
          {
            id: "installation",
            name: "Installation",
            description: "Setup of beds and mobility aids.",
          },
        ],
        products: [
          {
            id: "lit-medicalise",
            name: "Hospital beds",
            description:
              "Electric and manual beds for remaining at home.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "fauteuil-roulant",
            name: "Wheelchairs",
            description:
              "Manual and attendant wheelchairs for everyday mobility.",
            href: pathnames.equipment("fauteuil-roulant"),
          },
          {
            id: "consommables",
            name: "Consumables",
            description: "Protective pads, sheets, and everyday care accessories.",
          },
        ],
        brands: [
          { id: "invacare", name: "Invacare" },
          { id: "drive", name: "Drive DeVilbiss" },
        ],
        openingHours: [
          { id: "week", days: "Monday – Friday", hours: "9:00 – 18:00" },
          { id: "saturday", days: "Saturday", hours: "9:00 – 13:00" },
        ],
        seoDescription:
          "Atlas Médical in Casablanca: hospital beds, wheelchairs, and consumables, with delivery and installation.",
      },
    },
  },
  {
    id: "co_oxycare_maroc",
    slug: resolveStableSlug({
      publishedSlug: "oxycare-maroc",
      nextName: "OxyCare Maroc",
    }),
    name: "OxyCare Maroc",
    logo: {
      initials: "OC",
      alt: {
        fr: "Logo OxyCare Maroc",
        ar: "شعار أوكسي كير المغرب",
        en: "OxyCare Maroc logo",
      },
    },
    coverImage: {
      src: "/images/companies/oxycare-maroc-cover.jpg",
        alt: {
        fr: "Équipements d’oxygène et de respiration chez OxyCare Maroc à Rabat",
        ar: "تجهيزات الأكسجين والتنفس لدى أوكسي كير المغرب في الرباط",
        en: "Oxygen and respiratory equipment at OxyCare Maroc in Rabat",
      },
    },
    verificationStatus: "company_verified",
    primaryCategorySlug: "oxygene-respiration",
    citySlug: "rabat",
    phone: "+212537040506",
    website: "https://example.com/oxycare-maroc",
    socialLinks: [
      { network: "website", url: "https://example.com/oxycare-maroc" },
    ],
    deliveryAvailable: true,
    installationAvailable: true,
    maintenanceAvailable: true,
    rentalAvailable: true,
    saleAvailable: true,
    homeIntervention: false,
    equipmentSlugs: [
      "concentrateur-oxygene",
      "bouteille-oxygene",
      "nebuliseur",
      "cpap",
      "bipap",
      "oxymetre",
    ],
    homeCareServiceSlugs: [],
    gallery: [
      {
        src: "/images/companies/oxycare-maroc-cover.jpg",
        alt: {
          fr: "Concentrateurs et matériel respiratoire chez OxyCare Maroc",
          ar: "مكثّفات ومعدات تنفسية لدى أوكسي كير المغرب",
          en: "Concentrators and respiratory equipment at OxyCare Maroc",
        },
      },
    ],
    schemaType: "MedicalBusiness",
    lastUpdated: "2026-08-16",
    translations: {
      fr: {
        shortDescription:
          "Oxygène médical, concentrateurs et aérosols pour le domicile à Rabat.",
        description:
          "OxyCare Maroc fournit des solutions d’oxygène et de respiration à Rabat : vente et location de concentrateurs, bouteilles et aérosols. L’équipe assure la livraison, l’installation et le suivi technique, sans proposer de diagnostic médical.",
        primaryCategory: "Oxygène & respiration",
        categories: ["Oxygène & respiration", "Location", "Livraison"],
        city: "Rabat",
        address: "8 avenue Hassan II, Agdal, Rabat",
        interventionZones: ["Rabat", "Agdal", "Hay Riad"],
        deliveryZones: ["Rabat", "Salé", "Témara", "Kénitra"],
        services: [
          {
            id: "oxygene-domicile",
            name: "Oxygène à domicile",
            description:
              "Mise à disposition de concentrateurs et de bouteilles.",
          },
          {
            id: "location",
            name: "Location",
            description: "Location courte ou moyenne durée selon le besoin.",
          },
          {
            id: "maintenance",
            name: "Maintenance",
            description:
              "Entretien et assistance technique du matériel respiratoire.",
          },
        ],
        products: [
          {
            id: "concentrateur",
            name: "Concentrateurs d’oxygène",
            description: "Appareils pour l’oxygène à domicile.",
            href: pathnames.equipment("concentrateur-oxygene"),
          },
          {
            id: "bouteilles",
            name: "Bouteilles d’oxygène",
            description: "Bouteilles pour les déplacements et le relais.",
          },
          {
            id: "aerosols",
            name: "Aérosols",
            description:
              "Appareils de nébulisation pour le suivi respiratoire.",
          },
        ],
        brands: [
          { id: "philips", name: "Philips Respironics" },
          { id: "yuwell", name: "Yuwell" },
        ],
        openingHours: [
          { id: "week", days: "Lundi – vendredi", hours: "8h30 – 17h30" },
        ],
        seoDescription:
          "OxyCare Maroc à Rabat : concentrateurs, bouteilles d’oxygène et aérosols, en vente ou location, avec livraison.",
      },
      ar: {
        shortDescription:
          "أكسجين طبي ومكثّفات وأجهزة استنشاق للمنزل في الرباط.",
        description:
          "توفّر أوكسي كير المغرب حلول الأكسجين والتنفس في الرباط: بيع وتأجير المكثّفات والقوارير وأجهزة الاستنشاق. يؤمّن الفريق التوصيل والتركيب والمتابعة التقنية، دون تقديم تشخيص طبي.",
        primaryCategory: "الأكسجين والتنفس",
        categories: ["الأكسجين والتنفس", "تأجير", "توصيل"],
        city: "الرباط",
        address: "8 شارع الحسن الثاني، أكدال، الرباط",
        interventionZones: ["الرباط", "أكدال", "حي الرياض"],
        deliveryZones: ["الرباط", "سلا", "تمارة", "القنيطرة"],
        services: [
          {
            id: "oxygene-domicile",
            name: "أكسجين منزلي",
            description: "توفير مكثّفات وقوارير أكسجين.",
          },
          {
            id: "location",
            name: "تأجير",
            description: "تأجير قصير أو متوسط المدة حسب الحاجة.",
          },
          {
            id: "maintenance",
            name: "صيانة",
            description: "صيانة ومساعدة تقنية للمعدات التنفسية.",
          },
        ],
        products: [
          {
            id: "concentrateur",
            name: "مكثّفات الأكسجين",
            description: "أجهزة للأكسجين في المنزل.",
            href: pathnames.equipment("concentrateur-oxygene"),
          },
          {
            id: "bouteilles",
            name: "قوارير أكسجين",
            description: "قوارير للتنقل والدعم.",
          },
          {
            id: "aerosols",
            name: "أجهزة استنشاق",
            description: "أجهزة رذاذ للمتابعة التنفسية.",
          },
        ],
        brands: [
          { id: "philips", name: "Philips Respironics" },
          { id: "yuwell", name: "Yuwell" },
        ],
        openingHours: [
          { id: "week", days: "الاثنين – الجمعة", hours: "8:30 – 17:30" },
        ],
        seoDescription:
          "أوكسي كير المغرب في الرباط: مكثّفات وقوارير أكسجين وأجهزة استنشاق، للبيع أو التأجير، مع توصيل.",
      },
      en: {
        shortDescription:
          "Medical oxygen, concentrators, and nebulizers for home use in Rabat.",
        description:
          "OxyCare Maroc supplies oxygen and respiratory solutions in Rabat: sale and rental of concentrators, cylinders, and nebulizers. The team handles delivery, installation, and technical follow-up, without offering a medical diagnosis.",
        primaryCategory: "Oxygen & respiration",
        categories: ["Oxygen & respiration", "Rental", "Delivery"],
        city: "Rabat",
        address: "8 Avenue Hassan II, Agdal, Rabat",
        interventionZones: ["Rabat", "Agdal", "Hay Riad"],
        deliveryZones: ["Rabat", "Salé", "Temara", "Kenitra"],
        services: [
          {
            id: "oxygene-domicile",
            name: "Home oxygen",
            description:
              "Provision of concentrators and cylinders.",
          },
          {
            id: "location",
            name: "Rental",
            description: "Short- or medium-term rental depending on need.",
          },
          {
            id: "maintenance",
            name: "Maintenance",
            description:
              "Servicing and technical support for respiratory equipment.",
          },
        ],
        products: [
          {
            id: "concentrateur",
            name: "Oxygen concentrators",
            description: "Devices for home oxygen.",
            href: pathnames.equipment("concentrateur-oxygene"),
          },
          {
            id: "bouteilles",
            name: "Oxygen cylinders",
            description: "Cylinders for travel and backup.",
          },
          {
            id: "aerosols",
            name: "Nebulizers",
            description:
              "Nebulization devices for respiratory follow-up.",
          },
        ],
        brands: [
          { id: "philips", name: "Philips Respironics" },
          { id: "yuwell", name: "Yuwell" },
        ],
        openingHours: [
          { id: "week", days: "Monday – Friday", hours: "8:30 – 17:30" },
        ],
        seoDescription:
          "OxyCare Maroc in Rabat: concentrators, oxygen cylinders, and nebulizers, for sale or rental, with delivery.",
      },
    },
  },
  {
    id: "co_sante_confort",
    slug: resolveStableSlug({
      publishedSlug: "sante-confort",
      nextName: "Santé Confort",
    }),
    name: "Santé Confort",
    logo: {
      initials: "SC",
      alt: {
        fr: "Logo Santé Confort",
        ar: "شعار سانتي كونفور",
        en: "Santé Confort logo",
      },
    },
    coverImage: {
      src: "/images/companies/sante-confort-cover.jpg",
        alt: {
        fr: "Matériel médical en location dans un intérieur à Marrakech",
        ar: "تجهيزات طبية للتأجير في منزل بمراكش",
        en: "Medical equipment for rental in a home interior in Marrakech",
      },
    },
    verificationStatus: "identity_verified",
    primaryCategorySlug: "location-materiel",
    citySlug: "marrakech",
    phone: "+212524070809",
    socialLinks: [],
    deliveryAvailable: true,
    installationAvailable: true,
    maintenanceAvailable: true,
    rentalAvailable: true,
    saleAvailable: false,
    homeIntervention: false,
    equipmentSlugs: [
      "lit-medicalise",
      "matelas-anti-escarres",
      "deambulateur",
      "fauteuil-roulant",
      "leve-personne",
    ],
    homeCareServiceSlugs: [],
    gallery: [
      {
        src: "/images/companies/sante-confort-cover.jpg",
        alt: {
          fr: "Lit d’hôpital et aides à la mobilité proposés par Santé Confort",
          ar: "سرير مستشفى ووسائل مساعدة على الحركة من سانتي كونفور",
          en: "Hospital bed and mobility aids offered by Santé Confort",
        },
      },
    ],
    schemaType: "LocalBusiness",
    lastUpdated: "2026-08-10",
    translations: {
      fr: {
        shortDescription:
          "Location de lits, matelas et aides à la mobilité à Marrakech.",
        description:
          "Santé Confort propose la location de matériel médical à Marrakech : lits d’hôpital, matelas anti-escarres et déambulateurs. L’entreprise livre et installe le matériel pour une période définie. L’identité a été confirmée ; le statut vérifié d’entreprise n’est pas encore attribué.",
        primaryCategory: "Location de matériel",
        categories: ["Location de matériel", "Mobilité"],
        city: "Marrakech",
        address: "22 avenue Mohammed V, Guéliz, Marrakech",
        interventionZones: ["Marrakech", "Guéliz", "Hivernage"],
        deliveryZones: ["Marrakech", "Guéliz", "Targa"],
        services: [
          {
            id: "location-lits",
            name: "Location de lits",
            description: "Lits d’hôpital pour un séjour temporaire à domicile.",
          },
          {
            id: "matelas",
            name: "Matelas anti-escarres",
            description:
              "Prévention des points de pression pendant l’alitement.",
          },
          {
            id: "mobilite",
            name: "Aides à la mobilité",
            description: "Déambulateurs et accessoires de déplacement.",
          },
        ],
        products: [
          {
            id: "lit-hopital",
            name: "Lits d’hôpital",
            description: "Lits en location pour le maintien à domicile.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "matelas-anti-escarres",
            name: "Matelas anti-escarres",
            description: "Matelas de prévention pour les patients alités.",
          },
          {
            id: "deambulateurs",
            name: "Déambulateurs",
            description: "Aides à la marche pour le quotidien.",
          },
        ],
        brands: [{ id: "invacare", name: "Invacare" }],
        openingHours: [
          { id: "week", days: "Lundi – samedi", hours: "9h00 – 17h00" },
        ],
        seoDescription:
          "Santé Confort à Marrakech : location de lits d’hôpital, matelas anti-escarres et déambulateurs, avec livraison.",
      },
      ar: {
        shortDescription: "تأجير أسرّة وفرش ووسائل مساعدة على الحركة في مراكش.",
        description:
          "تقدّم سانتي كونفور تأجير التجهيزات الطبية في مراكش: أسرّة مستشفى وفرش مضادة للتقرحات ودعامات مشي. توصل المؤسسة المعدات وتركّبها لفترة محددة. تم تأكيد الهوية؛ ولم يُمنح بعد وضع المؤسسة الموثّقة.",
        primaryCategory: "تأجير التجهيزات",
        categories: ["تأجير التجهيزات", "حركة"],
        city: "مراكش",
        address: "22 شارع محمد الخامس، كيليز، مراكش",
        interventionZones: ["مراكش", "كيليز", "الأيفيرناج"],
        deliveryZones: ["مراكش", "كيليز", "تاركة"],
        services: [
          {
            id: "location-lits",
            name: "تأجير الأسرّة",
            description: "أسرّة مستشفى لإقامة مؤقتة في المنزل.",
          },
          {
            id: "matelas",
            name: "فرش مضادة للتقرحات",
            description: "وقاية من نقاط الضغط أثناء الرقود.",
          },
          {
            id: "mobilite",
            name: "وسائل مساعدة على الحركة",
            description: "دعامات مشي وإكسسوارات تنقّل.",
          },
        ],
        products: [
          {
            id: "lit-hopital",
            name: "أسرّة مستشفى",
            description: "أسرّة للتأجير للبقاء في المنزل.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "matelas-anti-escarres",
            name: "فرش مضادة للتقرحات",
            description: "فرش وقائية للمرضى الراقدين.",
          },
          {
            id: "deambulateurs",
            name: "دعامات مشي",
            description: "وسائل مساعدة على المشي يوميًا.",
          },
        ],
        brands: [{ id: "invacare", name: "Invacare" }],
        openingHours: [
          { id: "week", days: "الاثنين – السبت", hours: "9:00 – 17:00" },
        ],
        seoDescription:
          "سانتي كونفور في مراكش: تأجير أسرّة مستشفى وفرش مضادة للتقرحات ودعامات مشي، مع توصيل.",
      },
      en: {
        shortDescription:
          "Rental of beds, mattresses, and mobility aids in Marrakech.",
        description:
          "Santé Confort offers medical equipment rental in Marrakech: hospital beds, pressure-relief mattresses, and walking frames. The company delivers and installs the equipment for a defined period. Identity has been confirmed; company verified status has not yet been granted.",
        primaryCategory: "Equipment rental",
        categories: ["Equipment rental", "Mobility"],
        city: "Marrakech",
        address: "22 Avenue Mohammed V, Gueliz, Marrakech",
        interventionZones: ["Marrakech", "Gueliz", "Hivernage"],
        deliveryZones: ["Marrakech", "Gueliz", "Targa"],
        services: [
          {
            id: "location-lits",
            name: "Bed rental",
            description: "Hospital beds for a temporary stay at home.",
          },
          {
            id: "matelas",
            name: "Pressure-relief mattresses",
            description:
              "Prevention of pressure points during bed rest.",
          },
          {
            id: "mobilite",
            name: "Mobility aids",
            description: "Walking frames and mobility accessories.",
          },
        ],
        products: [
          {
            id: "lit-hopital",
            name: "Hospital beds",
            description: "Beds for rental to remain at home.",
            href: pathnames.equipment("lit-medicalise"),
          },
          {
            id: "matelas-anti-escarres",
            name: "Pressure-relief mattresses",
            description: "Prevention mattresses for bedridden patients.",
          },
          {
            id: "deambulateurs",
            name: "Walking frames",
            description: "Walking aids for everyday use.",
          },
        ],
        brands: [{ id: "invacare", name: "Invacare" }],
        openingHours: [
          { id: "week", days: "Monday – Saturday", hours: "9:00 – 17:00" },
        ],
        seoDescription:
          "Santé Confort in Marrakech: rental of hospital beds, pressure-relief mattresses, and walking frames, with delivery.",
      },
    },
  },
  {
    id: "co_assistance_medicale_agadir",
    slug: resolveStableSlug({
      publishedSlug: "assistance-medicale-agadir",
      nextName: "Assistance Médicale Agadir",
    }),
    name: "Assistance Médicale Agadir",
    logo: {
      initials: "AMA",
      alt: {
        fr: "Logo Assistance Médicale Agadir",
        ar: "شعار المساعدة الطبية أكادير",
        en: "Assistance Médicale Agadir logo",
      },
    },
    coverImage: {
      src: "/images/companies/assistance-medicale-agadir-cover.jpg",
        alt: {
        fr: "Infirmière à domicile se rendant chez un patient à Agadir",
        ar: "ممرضة منزلية في طريقها إلى مريض في أكادير",
        en: "Home nurse on the way to a patient in Agadir",
      },
    },
    verificationStatus: "company_verified",
    primaryCategorySlug: "soins-domicile",
    citySlug: "agadir",
    phone: "+212528101112",
    socialLinks: [],
    deliveryAvailable: false,
    installationAvailable: false,
    maintenanceAvailable: false,
    rentalAvailable: false,
    saleAvailable: false,
    homeIntervention: true,
    equipmentSlugs: [],
    homeCareServiceSlugs: [
      "infirmier-a-domicile",
      "aide-personnes-agees",
      "accompagnement-post-operatoire",
      "assistance-malades",
    ],
    gallery: [
      {
        src: "/images/companies/assistance-medicale-agadir-cover.jpg",
        alt: {
          fr: "Intervention de soins à domicile à Agadir",
          ar: "تدخل رعاية منزلية في أكادير",
          en: "Home care visit in Agadir",
        },
      },
    ],
    schemaType: "MedicalBusiness",
    lastUpdated: "2026-08-14",
    translations: {
      fr: {
        shortDescription:
          "Soins infirmiers, aide à la personne et suivi post-opératoire à domicile à Agadir.",
        description:
          "Assistance Médicale Agadir organise des interventions à domicile : soins infirmiers, aide aux personnes âgées et suivi après une hospitalisation. Les soignants se déplacent dans la zone d’Agadir. L’entreprise ne vend pas de matériel et ne propose pas de prise de rendez-vous en ligne.",
        primaryCategory: "Soins à domicile",
        categories: ["Soins à domicile", "Aide à la personne"],
        city: "Agadir",
        address: "Bureau d’accueil, 5 avenue Hassan II, Agadir",
        interventionZones: ["Agadir", "Talborjt", "Hay Mohammadi"],
        deliveryZones: [],
        services: [
          {
            id: "infirmiers",
            name: "Infirmiers à domicile",
            description: "Soins infirmiers au domicile du patient.",
            href: pathnames.homeCareService("infirmier-a-domicile"),
          },
          {
            id: "aide-personne",
            name: "Aide à la personne",
            description: "Accompagnement des gestes du quotidien.",
            href: pathnames.homeCareService("aide-personnes-agees"),
          },
          {
            id: "post-op",
            name: "Suivi post-opératoire",
            description: "Soins et surveillance après une intervention.",
          },
        ],
        products: [],
        brands: [],
        openingHours: [],
        seoDescription:
          "Assistance Médicale Agadir : soins infirmiers, aide à la personne et suivi post-opératoire à domicile.",
      },
      ar: {
        shortDescription:
          "رعاية تمريضية ومساعدة للأشخاص ومتابعة بعد العمليات في المنزل بأكادير.",
        description:
          "تنظّم المساعدة الطبية أكادير تدخلات منزلية: رعاية تمريضية ومساعدة لكبار السن ومتابعة بعد الاستشفاء. ينتقل مقدّمو الرعاية في منطقة أكادير. لا تبيع المؤسسة تجهيزات ولا توفّر حجز مواعيد عبر الإنترنت.",
        primaryCategory: "الرعاية المنزلية",
        categories: ["الرعاية المنزلية", "مساعدة الأشخاص"],
        city: "أكادير",
        address: "مكتب الاستقبال، 5 شارع الحسن الثاني، أكادير",
        interventionZones: ["أكادير", "تالبورجت", "حي المحمدي"],
        deliveryZones: [],
        services: [
          {
            id: "infirmiers",
            name: "ممرضون منزليون",
            description: "رعاية تمريضية في منزل المريض.",
            href: pathnames.homeCareService("infirmier-a-domicile"),
          },
          {
            id: "aide-personne",
            name: "مساعدة الأشخاص",
            description: "مرافقة في أنشطة الحياة اليومية.",
            href: pathnames.homeCareService("aide-personnes-agees"),
          },
          {
            id: "post-op",
            name: "متابعة بعد العملية",
            description: "رعاية ومراقبة بعد التدخل.",
          },
        ],
        products: [],
        brands: [],
        openingHours: [],
        seoDescription:
          "المساعدة الطبية أكادير: رعاية تمريضية ومساعدة للأشخاص ومتابعة بعد العمليات في المنزل.",
      },
      en: {
        shortDescription:
          "Nursing care, personal support, and post-operative follow-up at home in Agadir.",
        description:
          "Assistance Médicale Agadir organizes home visits: nursing care, support for older adults, and follow-up after a hospital stay. Caregivers travel within the Agadir area. The company does not sell equipment and does not offer online appointment booking.",
        primaryCategory: "Home care",
        categories: ["Home care", "Personal support"],
        city: "Agadir",
        address: "Reception office, 5 Avenue Hassan II, Agadir",
        interventionZones: ["Agadir", "Talborjt", "Hay Mohammadi"],
        deliveryZones: [],
        services: [
          {
            id: "infirmiers",
            name: "Home nurses",
            description: "Nursing care at the patient’s home.",
            href: pathnames.homeCareService("infirmier-a-domicile"),
          },
          {
            id: "aide-personne",
            name: "Personal support",
            description: "Support with everyday tasks.",
            href: pathnames.homeCareService("aide-personnes-agees"),
          },
          {
            id: "post-op",
            name: "Post-operative follow-up",
            description: "Care and monitoring after a procedure.",
          },
        ],
        products: [],
        brands: [],
        openingHours: [],
        seoDescription:
          "Assistance Médicale Agadir: nursing care, personal support, and post-operative follow-up at home.",
      },
    },
  },
  {
    id: "co_ambulances_casa_urgence",
    slug: resolveStableSlug({
      publishedSlug: "ambulances-casa-urgence",
      nextName: "Ambulances Casa Urgence",
    }),
    name: "Ambulances Casa Urgence",
    logo: {
      initials: "AC",
      alt: {
        fr: "Logo Ambulances Casa Urgence",
        ar: "شعار سيارات إسعاف كازا أورجونس",
        en: "Ambulances Casa Urgence logo",
      },
    },
    coverImage: {
      src: "/images/companies/atlas-medical-cover.jpg",
        alt: {
        fr: "Ambulance privée prête au départ à Casablanca",
        ar: "سيارة إسعاف خاصة جاهزة للمغادرة في الدار البيضاء",
        en: "Private ambulance ready to leave in Casablanca",
      },
    },
    verificationStatus: "company_verified",
    primaryCategorySlug: "ambulance-transport",
    citySlug: "casablanca",
    phone: "+212522191021",
    socialLinks: [],
    deliveryAvailable: false,
    installationAvailable: false,
    maintenanceAvailable: false,
    rentalAvailable: false,
    saleAvailable: false,
    homeIntervention: true,
    equipmentSlugs: [],
    homeCareServiceSlugs: ["ambulance-privee", "transport-patients"],
    gallery: [
      {
        src: "/images/companies/atlas-medical-cover.jpg",
        alt: {
          fr: "Transport sanitaire organisé à Casablanca",
          ar: "نقل صحي منظّم في الدار البيضاء",
          en: "Organized medical transport in Casablanca",
        },
      },
    ],
    schemaType: "MedicalBusiness",
    lastUpdated: "2026-08-11",
    translations: {
      fr: {
        shortDescription:
          "Ambulance privée et transport de patients à Casablanca, sur demande directe.",
        description:
          "Ambulances Casa Urgence organise des transports sanitaires et des transferts de patients à Casablanca. Le service se confirme directement auprès de l’entreprise. Annuaire Santé ne gère pas les urgences ni la réservation en ligne.",
        primaryCategory: "Ambulance & transport",
        categories: ["Ambulance privée", "Transport de patients"],
        city: "Casablanca",
        address: "Dépôt, zone industrielle Sidi Bernoussi, Casablanca",
        interventionZones: ["Casablanca", "Mohammedia", "Aïn Sebaâ"],
        deliveryZones: [],
        services: [
          {
            id: "ambulance",
            name: "Ambulance privée",
            description: "Transport sanitaire en ambulance privée.",
            href: pathnames.homeCareService("ambulance-privee"),
          },
          {
            id: "transport",
            name: "Transport de patients",
            description: "Transferts de patients vers un établissement de santé.",
            href: pathnames.homeCareService("transport-patients"),
          },
        ],
        products: [],
        brands: [],
        openingHours: [
          { id: "all", days: "Tous les jours", hours: "Selon demande" },
        ],
        seoDescription:
          "Ambulances Casa Urgence à Casablanca : ambulance privée et transport de patients. Contactez l’entreprise pour confirmer une prise en charge.",
      },
      ar: {
        shortDescription:
          "سيارة إسعاف خاصة ونقل المرضى في الدار البيضاء، بطلب مباشر.",
        description:
          "تنظّم سيارات إسعاف كازا أورجونس النقل الصحي ونقل المرضى في الدار البيضاء. يُؤكَّد الخدمة مباشرة مع المؤسسة. دليل الصحة لا يدير الطوارئ ولا الحجز عبر الإنترنت.",
        primaryCategory: "الإسعاف والنقل الطبي",
        categories: ["سيارة إسعاف خاصة", "نقل المرضى"],
        city: "الدار البيضاء",
        address: "المستودع، المنطقة الصناعية سيدي برنوصي، الدار البيضاء",
        interventionZones: ["الدار البيضاء", "المحمدية", "عين السبع"],
        deliveryZones: [],
        services: [
          {
            id: "ambulance",
            name: "سيارة إسعاف خاصة",
            description: "نقل صحي بسيارة إسعاف خاصة.",
            href: pathnames.homeCareService("ambulance-privee"),
          },
          {
            id: "transport",
            name: "نقل المرضى",
            description: "نقل المرضى إلى مؤسسة صحية.",
            href: pathnames.homeCareService("transport-patients"),
          },
        ],
        products: [],
        brands: [],
        openingHours: [
          { id: "all", days: "كل الأيام", hours: "حسب الطلب" },
        ],
        seoDescription:
          "سيارات إسعاف كازا أورجونس في الدار البيضاء: سيارة إسعاف خاصة ونقل المرضى. تواصلوا مع المؤسسة لتأكيد التكفل.",
      },
      en: {
        shortDescription:
          "Private ambulance and patient transport in Casablanca, on direct request.",
        description:
          "Ambulances Casa Urgence organizes medical transport and patient transfers in Casablanca. The service is confirmed directly with the company. Annuaire Santé does not handle emergencies or online booking.",
        primaryCategory: "Ambulance & transport",
        categories: ["Private ambulance", "Patient transport"],
        city: "Casablanca",
        address: "Depot, Sidi Bernoussi industrial zone, Casablanca",
        interventionZones: ["Casablanca", "Mohammedia", "Aïn Sebaâ"],
        deliveryZones: [],
        services: [
          {
            id: "ambulance",
            name: "Private ambulance",
            description: "Medical transport by private ambulance.",
            href: pathnames.homeCareService("ambulance-privee"),
          },
          {
            id: "transport",
            name: "Patient transport",
            description: "Patient transfers to a healthcare facility.",
            href: pathnames.homeCareService("transport-patients"),
          },
        ],
        products: [],
        brands: [],
        openingHours: [
          { id: "all", days: "Every day", hours: "On request" },
        ],
        seoDescription:
          "Ambulances Casa Urgence in Casablanca: private ambulance and patient transport. Contact the company to confirm a transfer.",
      },
    },
  },
] as const satisfies readonly CompanyProfile[];

const companiesBySlug = new Map(
  COMPANY_PROFILES.map((company) => [company.slug, company]),
);

export function listCompanyProfiles(): readonly CompanyProfile[] {
  return COMPANY_PROFILES;
}

export function getCompanyBySlug(slug: string): CompanyProfile | undefined {
  return companiesBySlug.get(slug);
}

export function getLocalizedCompany(
  company: CompanyProfile,
  locale: AppLocale,
): LocalizedCompanyCopy {
  return company.translations[locale];
}

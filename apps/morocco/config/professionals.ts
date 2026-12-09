import { resolveStableSlug } from "@annuaire-sante/seo/slug";

import type { AppLocale } from "../i18n/locales.ts";
import type {
  LocalizedProfessionalCopy,
  ProfessionalProfile,
} from "../domain/professional.ts";

const PROFESSIONAL_PROFILES = [
  {
    id: "pro_salma_bennani",
    slug: resolveStableSlug({
      publishedSlug: "dr-salma-bennani",
      nextName: "Dr. Salma Bennani",
    }),
    firstName: "Salma",
    lastName: "Bennani",
    displayName: "Dr. Salma Bennani",
    profileImage: {
      src: "/images/professionals/salma-bennani-portrait.jpg",
      alt: {
        fr: "Portrait de Dr. Salma Bennani, médecin généraliste à Casablanca",
        ar: "صورة الدكتورة سلمى بناني، طبيبة عامة في الدار البيضاء",
        en: "Portrait of Dr. Salma Bennani, general practitioner in Casablanca",
      },
    },
    verificationStatus: "professional_verified",
    citySlug: "casablanca",
    specialtySlug: "medecin-generaliste",
    homeCareServiceSlugs: [],
    homeVisit: false,
    cabinetAvailable: true,
    previewAvailability: "clinic",
    phone: "+212522010203",
    lastUpdated: "2026-08-12",
    translations: {
      fr: {
        profession: "Médecin généraliste",
        specialty: "Médecine générale",
        city: "Casablanca",
        bio: "Médecin généraliste à Casablanca, Dr. Salma Bennani accompagne les patients et les familles pour le suivi courant, la prévention et l’orientation vers des soins spécialisés lorsque c’est nécessaire.",
        experience: "12 ans d’exercice en médecine générale",
        availability:
          "Consultations en cabinet du lundi au vendredi, sur prise de contact préalable.",
        interventionZones: ["Casablanca", "Aïn Chock", "Maarif"],
        languages: ["Français", "Arabe"],
        services: [
          {
            id: "consultations",
            name: "Consultations",
            description:
              "Consultations de médecine générale pour adultes et familles.",
          },
          {
            id: "suivi-familial",
            name: "Suivi familial",
            description:
              "Suivi régulier des patients et coordination des soins.",
          },
          {
            id: "prevention",
            name: "Prévention",
            description:
              "Conseils de prévention, dépistage et suivi des facteurs de risque.",
          },
        ],
        qualifications: [
          {
            id: "doctorat",
            title: "Doctorat en médecine",
            issuer: "Faculté de médecine et de pharmacie de Casablanca",
            year: "2013",
          },
          {
            id: "generaliste",
            title: "Médecine générale",
            issuer: "Ordre des médecins",
          },
        ],
        indicativePrice: "Consultation à partir de 250 MAD",
        seoDescription:
          "Dr. Salma Bennani, médecin généraliste à Casablanca. Consultez ses services, sa zone d’intervention et ses informations de contact sur Annuaire Santé.",
      },
      ar: {
        profession: "طبيبة عامة",
        specialty: "الطب العام",
        city: "الدار البيضاء",
        bio: "طبيبة عامة في الدار البيضاء، ترافق الدكتورة سلمى بناني المرضى والعائلات في المتابعة اليومية والوقاية والتوجيه نحو رعاية متخصصة عند الحاجة.",
        experience: "12 سنة من الممارسة في الطب العام",
        availability:
          "استشارات في العيادة من الاثنين إلى الجمعة، بعد التواصل المسبق.",
        interventionZones: ["الدار البيضاء", "عين الشق", "المعاريف"],
        languages: ["الفرنسية", "العربية"],
        services: [
          {
            id: "consultations",
            name: "استشارات",
            description: "استشارات طب عام للبالغين والعائلات.",
          },
          {
            id: "suivi-familial",
            name: "متابعة عائلية",
            description: "متابعة منتظمة للمرضى وتنسيق الرعاية.",
          },
          {
            id: "prevention",
            name: "وقاية",
            description: "نصائح وقائية وفحص ومتابعة عوامل الخطر.",
          },
        ],
        qualifications: [
          {
            id: "doctorat",
            title: "دكتوراه في الطب",
            issuer: "كلية الطب والصيدلة بالدار البيضاء",
            year: "2013",
          },
          {
            id: "generaliste",
            title: "الطب العام",
            issuer: "هيئة الأطباء",
          },
        ],
        indicativePrice: "الاستشارة ابتداءً من 250 درهم",
        seoDescription:
          "الدكتورة سلمى بناني، طبيبة عامة في الدار البيضاء. اطّلع على خدماتها ومنطقة تدخلها ومعلومات التواصل على دليل الصحة.",
      },
      en: {
        profession: "General practitioner",
        specialty: "General medicine",
        city: "Casablanca",
        bio: "A general practitioner in Casablanca, Dr. Salma Bennani supports patients and families with routine follow-up, prevention, and referral to specialist care when needed.",
        experience: "12 years of practice in general medicine",
        availability:
          "Clinic consultations Monday to Friday, by prior contact.",
        interventionZones: ["Casablanca", "Aïn Chock", "Maarif"],
        languages: ["French", "Arabic"],
        services: [
          {
            id: "consultations",
            name: "Consultations",
            description:
              "General medicine consultations for adults and families.",
          },
          {
            id: "suivi-familial",
            name: "Family follow-up",
            description:
              "Regular patient follow-up and care coordination.",
          },
          {
            id: "prevention",
            name: "Prevention",
            description:
              "Prevention advice, screening, and follow-up of risk factors.",
          },
        ],
        qualifications: [
          {
            id: "doctorat",
            title: "Doctor of Medicine",
            issuer: "Faculty of Medicine and Pharmacy of Casablanca",
            year: "2013",
          },
          {
            id: "generaliste",
            title: "General medicine",
            issuer: "Order of Physicians",
          },
        ],
        indicativePrice: "Consultations from 250 MAD",
        seoDescription:
          "Dr. Salma Bennani, general practitioner in Casablanca. View her services, coverage area, and contact details on Annuaire Santé.",
      },
    },
  },
  {
    id: "pro_youssef_el_amrani",
    slug: resolveStableSlug({
      publishedSlug: "youssef-el-amrani",
      nextName: "Youssef El Amrani",
    }),
    firstName: "Youssef",
    lastName: "El Amrani",
    displayName: "Youssef El Amrani",
    profileImage: {
      src: "/images/professionals/youssef-el-amrani-portrait.jpg",
      alt: {
        fr: "Portrait de Youssef El Amrani, kinésithérapeute à Rabat",
        ar: "صورة يوسف العمراني، أخصائي علاج طبيعي في الرباط",
        en: "Portrait of Youssef El Amrani, physiotherapist in Rabat",
      },
    },
    verificationStatus: "professional_verified",
    citySlug: "rabat",
    specialtySlug: "kinesitherapeute",
    homeCareServiceSlugs: [
      "kinesitherapie-a-domicile",
      "reeducation-a-domicile",
    ],
    homeVisit: true,
    cabinetAvailable: true,
    previewAvailability: "this-week",
    phone: "+212537040506",
    lastUpdated: "2026-08-18",
    translations: {
      fr: {
        profession: "Kinésithérapeute",
        specialty: "Rééducation",
        city: "Rabat",
        bio: "Kinésithérapeute à Rabat, Youssef El Amrani propose des séances de rééducation pour les douleurs, les suites de traumatismes et le retour à la mobilité, en cabinet ou à domicile.",
        experience: "9 ans d’exercice en kinésithérapie",
        availability:
          "Créneaux disponibles cette semaine, en cabinet ou à domicile selon le besoin.",
        interventionZones: ["Rabat", "Salé", "Témara"],
        languages: ["Français", "Arabe"],
        services: [
          {
            id: "reeducation",
            name: "Rééducation",
            description:
              "Rééducation fonctionnelle après blessure ou chirurgie.",
          },
          {
            id: "traumatologie",
            name: "Traumatologie",
            description:
              "Prise en charge des douleurs et limitations liées à un traumatisme.",
          },
          {
            id: "douleurs-chroniques",
            name: "Douleurs chroniques",
            description:
              "Accompagnement des douleurs persistantes et de la mobilité quotidienne.",
          },
        ],
        qualifications: [
          {
            id: "kine",
            title: "Diplôme d’État de masseur-kinésithérapeute",
            year: "2016",
          },
        ],
        seoDescription:
          "Youssef El Amrani, kinésithérapeute à Rabat. Rééducation, traumatologie et soins à domicile sur Annuaire Santé.",
      },
      ar: {
        profession: "أخصائي علاج طبيعي",
        specialty: "إعادة التأهيل",
        city: "الرباط",
        bio: "أخصائي علاج طبيعي في الرباط، يقدّم يوسف العمراني جلسات إعادة تأهيل للآلام وما بعد الإصابات واستعادة الحركة، في العيادة أو في المنزل.",
        experience: "9 سنوات من الممارسة في العلاج الطبيعي",
        availability:
          "مواعيد متاحة هذا الأسبوع، في العيادة أو في المنزل حسب الحاجة.",
        interventionZones: ["الرباط", "سلا", "تمارة"],
        languages: ["الفرنسية", "العربية"],
        services: [
          {
            id: "reeducation",
            name: "إعادة تأهيل",
            description: "إعادة تأهيل وظيفي بعد إصابة أو عملية جراحية.",
          },
          {
            id: "traumatologie",
            name: "إصابات رضية",
            description: "متابعة الآلام والقيود المرتبطة بإصابة.",
          },
          {
            id: "douleurs-chroniques",
            name: "آلام مزمنة",
            description: "مرافقة الآلام المستمرة وتحسين الحركة اليومية.",
          },
        ],
        qualifications: [
          {
            id: "kine",
            title: "دبلوم دولة في العلاج الطبيعي",
            year: "2016",
          },
        ],
        seoDescription:
          "يوسف العمراني، أخصائي علاج طبيعي في الرباط. إعادة تأهيل وعلاج إصابات ورعاية منزلية على دليل الصحة.",
      },
      en: {
        profession: "Physiotherapist",
        specialty: "Rehabilitation",
        city: "Rabat",
        bio: "A physiotherapist in Rabat, Youssef El Amrani offers rehabilitation sessions for pain, post-injury recovery, and return to mobility, in clinic or at home.",
        experience: "9 years of practice in physiotherapy",
        availability:
          "Slots available this week, in clinic or at home depending on need.",
        interventionZones: ["Rabat", "Salé", "Temara"],
        languages: ["French", "Arabic"],
        services: [
          {
            id: "reeducation",
            name: "Rehabilitation",
            description:
              "Functional rehabilitation after injury or surgery.",
          },
          {
            id: "traumatologie",
            name: "Trauma care",
            description:
              "Support for pain and limitations related to an injury.",
          },
          {
            id: "douleurs-chroniques",
            name: "Chronic pain",
            description:
              "Support for persistent pain and everyday mobility.",
          },
        ],
        qualifications: [
          {
            id: "kine",
            title: "State diploma in physiotherapy",
            year: "2016",
          },
        ],
        seoDescription:
          "Youssef El Amrani, physiotherapist in Rabat. Rehabilitation, trauma care, and home visits on Annuaire Santé.",
      },
    },
  },
  {
    id: "pro_fatima_zahra_alaoui",
    slug: resolveStableSlug({
      publishedSlug: "fatima-zahra-alaoui",
      nextName: "Fatima Zahra Alaoui",
    }),
    firstName: "Fatima Zahra",
    lastName: "Alaoui",
    displayName: "Fatima Zahra Alaoui",
    profileImage: {
      src: "/images/professionals/fatima-zahra-alaoui-portrait.jpg",
      alt: {
        fr: "Portrait de Fatima Zahra Alaoui, infirmière à Marrakech",
        ar: "صورة فاطمة الزهراء العلوي، ممرضة في مراكش",
        en: "Portrait of Fatima Zahra Alaoui, nurse in Marrakech",
      },
    },
    verificationStatus: "professional_verified",
    citySlug: "marrakech",
    specialtySlug: "infirmier",
    homeCareServiceSlugs: [
      "infirmier-a-domicile",
      "accompagnement-post-operatoire",
      "assistance-malades",
    ],
    homeVisit: true,
    cabinetAvailable: false,
    previewAvailability: "home-visit",
    phone: "+212524070809",
    lastUpdated: "2026-08-08",
    translations: {
      fr: {
        profession: "Infirmière",
        specialty: "Soins à domicile",
        city: "Marrakech",
        bio: "Infirmière à Marrakech, Fatima Zahra Alaoui intervient à domicile pour les soins courants, les pansements et le suivi post-opératoire, en lien avec le prescripteur lorsque c’est nécessaire.",
        experience: "8 ans de soins infirmiers, dont 5 à domicile",
        availability:
          "Interventions à domicile en semaine, selon la zone et la demande.",
        interventionZones: ["Marrakech", "Guéliz", "Hivernage"],
        languages: ["Français", "Arabe"],
        services: [
          {
            id: "soins-domicile",
            name: "Soins à domicile",
            description: "Soins infirmiers au domicile du patient.",
          },
          {
            id: "pansements",
            name: "Pansements",
            description: "Réfection de pansements et suivi local.",
          },
          {
            id: "post-op",
            name: "Post-opératoire",
            description: "Accompagnement des soins après une intervention.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "Diplôme d’État d’infirmier",
            year: "2017",
          },
        ],
        seoDescription:
          "Fatima Zahra Alaoui, infirmière à Marrakech. Soins à domicile, pansements et suivi post-opératoire sur Annuaire Santé.",
      },
      ar: {
        profession: "ممرضة",
        specialty: "الرعاية المنزلية",
        city: "مراكش",
        bio: "ممرضة في مراكش، تتدخل فاطمة الزهراء العلوي في المنزل للرعاية اليومية وتغيير الضمادات والمتابعة بعد العمليات، بالتنسيق مع الطبيب عند الحاجة.",
        experience: "8 سنوات في التمريض، منها 5 سنوات في الرعاية المنزلية",
        availability: "تدخلات منزلية خلال أيام الأسبوع حسب المنطقة والطلب.",
        interventionZones: ["مراكش", "كيليز", "الأيفيرناج"],
        languages: ["الفرنسية", "العربية"],
        services: [
          {
            id: "soins-domicile",
            name: "رعاية منزلية",
            description: "رعاية تمريضية في منزل المريض.",
          },
          {
            id: "pansements",
            name: "ضمادات",
            description: "تغيير الضمادات ومتابعة موضع الجرح.",
          },
          {
            id: "post-op",
            name: "بعد العملية",
            description: "مرافقة الرعاية بعد التدخل الجراحي.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "دبلوم دولة في التمريض",
            year: "2017",
          },
        ],
        seoDescription:
          "فاطمة الزهراء العلوي، ممرضة في مراكش. رعاية منزلية وضمادات ومتابعة بعد العمليات على دليل الصحة.",
      },
      en: {
        profession: "Nurse",
        specialty: "Home care",
        city: "Marrakech",
        bio: "A nurse in Marrakech, Fatima Zahra Alaoui provides home visits for routine care, dressings, and post-operative follow-up, in coordination with the prescribing clinician when needed.",
        experience: "8 years of nursing care, including 5 at home",
        availability:
          "Home visits on weekdays, depending on the area and demand.",
        interventionZones: ["Marrakech", "Gueliz", "Hivernage"],
        languages: ["French", "Arabic"],
        services: [
          {
            id: "soins-domicile",
            name: "Home care",
            description: "Nursing care at the patient’s home.",
          },
          {
            id: "pansements",
            name: "Dressings",
            description: "Dressing changes and local follow-up.",
          },
          {
            id: "post-op",
            name: "Post-operative care",
            description: "Support with care after a procedure.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "State nursing diploma",
            year: "2017",
          },
        ],
        seoDescription:
          "Fatima Zahra Alaoui, nurse in Marrakech. Home care, dressings, and post-operative follow-up on Annuaire Santé.",
      },
    },
  },
  {
    id: "pro_amine_idrissi",
    slug: resolveStableSlug({
      publishedSlug: "amine-idrissi",
      nextName: "Amine Idrissi",
    }),
    firstName: "Amine",
    lastName: "Idrissi",
    displayName: "Amine Idrissi",
    profileImage: {
      src: "/images/professionals/amine-idrissi-portrait.jpg",
      alt: {
        fr: "Portrait d’Amine Idrissi, physiothérapeute à Agadir",
        ar: "صورة أمين الإدريسي، أخصائي علاج فيزيائي في أكادير",
        en: "Portrait of Amine Idrissi, physiotherapist in Agadir",
      },
    },
    verificationStatus: "identity_verified",
    citySlug: "agadir",
    specialtySlug: "kinesitherapeute",
    homeCareServiceSlugs: [],
    homeVisit: false,
    cabinetAvailable: true,
    previewAvailability: "this-week",
    phone: "+212528101112",
    website: "https://example.com/amine-idrissi",
    lastUpdated: "2026-07-30",
    translations: {
      fr: {
        profession: "Physiothérapeute",
        specialty: "Rééducation sportive",
        city: "Agadir",
        bio: "Physiothérapeute à Agadir, Amine Idrissi accompagne les patients pour la mobilité, la posture et la rééducation sportive, en cabinet.",
        experience: "6 ans d’exercice en physiothérapie",
        availability: "Disponible cette semaine pour des séances en cabinet.",
        interventionZones: ["Agadir", "Hay Mohammadi"],
        languages: ["Français", "Arabe", "Anglais"],
        services: [
          {
            id: "sport",
            name: "Rééducation sportive",
            description: "Retour à l’activité après une blessure sportive.",
          },
          {
            id: "mobilite",
            name: "Mobilité",
            description:
              "Travail de mobilité et de récupération fonctionnelle.",
          },
          {
            id: "posture",
            name: "Posture",
            description: "Accompagnement postural et prévention des douleurs.",
          },
        ],
        qualifications: [
          {
            id: "physio",
            title: "Diplôme de physiothérapie",
            year: "2019",
          },
        ],
        seoDescription:
          "Amine Idrissi, physiothérapeute à Agadir. Rééducation sportive, mobilité et posture sur Annuaire Santé.",
      },
      ar: {
        profession: "أخصائي علاج فيزيائي",
        specialty: "إعادة التأهيل الرياضي",
        city: "أكادير",
        bio: "أخصائي علاج فيزيائي في أكادير، يرافق أمين الإدريسي المرضى لتحسين الحركة والوضعية وإعادة التأهيل الرياضي داخل العيادة.",
        experience: "6 سنوات من الممارسة في العلاج الفيزيائي",
        availability: "متاح هذا الأسبوع لجلسات في العيادة.",
        interventionZones: ["أكادير", "حي المحمدي"],
        languages: ["الفرنسية", "العربية", "الإنجليزية"],
        services: [
          {
            id: "sport",
            name: "إعادة تأهيل رياضي",
            description: "العودة إلى النشاط بعد إصابة رياضية.",
          },
          {
            id: "mobilite",
            name: "حركة",
            description: "عمل على الحركة والاستعادة الوظيفية.",
          },
          {
            id: "posture",
            name: "وضعية",
            description: "مرافقة وضعية الجسم والوقاية من الآلام.",
          },
        ],
        qualifications: [
          {
            id: "physio",
            title: "دبلوم في العلاج الفيزيائي",
            year: "2019",
          },
        ],
        seoDescription:
          "أمين الإدريسي، أخصائي علاج فيزيائي في أكادير. إعادة تأهيل رياضي وحركة ووضعية على دليل الصحة.",
      },
      en: {
        profession: "Physiotherapist",
        specialty: "Sports rehabilitation",
        city: "Agadir",
        bio: "A physiotherapist in Agadir, Amine Idrissi supports patients with mobility, posture, and sports rehabilitation, in clinic.",
        experience: "6 years of practice in physiotherapy",
        availability: "Available this week for clinic sessions.",
        interventionZones: ["Agadir", "Hay Mohammadi"],
        languages: ["French", "Arabic", "English"],
        services: [
          {
            id: "sport",
            name: "Sports rehabilitation",
            description: "Return to activity after a sports injury.",
          },
          {
            id: "mobilite",
            name: "Mobility",
            description:
              "Mobility work and functional recovery.",
          },
          {
            id: "posture",
            name: "Posture",
            description: "Postural support and pain prevention.",
          },
        ],
        qualifications: [
          {
            id: "physio",
            title: "Diploma in physiotherapy",
            year: "2019",
          },
        ],
        seoDescription:
          "Amine Idrissi, physiotherapist in Agadir. Sports rehabilitation, mobility, and posture on Annuaire Santé.",
      },
    },
  },
  {
    id: "pro_leila_mansouri",
    slug: resolveStableSlug({
      publishedSlug: "leila-mansouri",
      nextName: "Leila Mansouri",
    }),
    firstName: "Leila",
    lastName: "Mansouri",
    displayName: "Leila Mansouri",
    profileImage: {
      src: "/images/professionals/fatima-zahra-alaoui-portrait.jpg",
      alt: {
        fr: "Portrait de Leila Mansouri, infirmière à Casablanca",
        ar: "صورة ليلى منصوري، ممرضة في الدار البيضاء",
        en: "Portrait of Leila Mansouri, nurse in Casablanca",
      },
    },
    verificationStatus: "professional_verified",
    citySlug: "casablanca",
    specialtySlug: "infirmier",
    homeCareServiceSlugs: [
      "infirmier-a-domicile",
      "accompagnement-post-operatoire",
    ],
    homeVisit: true,
    cabinetAvailable: false,
    previewAvailability: "home-visit",
    phone: "+212522131415",
    lastUpdated: "2026-08-16",
    translations: {
      fr: {
        profession: "Infirmière",
        specialty: "Soins à domicile",
        city: "Casablanca",
        bio: "Infirmière à Casablanca, Leila Mansouri intervient à domicile pour les soins infirmiers, les pansements et le suivi après une hospitalisation.",
        experience: "10 ans de soins infirmiers à domicile",
        availability:
          "Interventions à domicile en semaine, selon la zone et la demande.",
        interventionZones: ["Casablanca", "Maarif", "Aïn Chock"],
        languages: ["Français", "Arabe"],
        services: [
          {
            id: "soins-domicile",
            name: "Soins à domicile",
            description: "Soins infirmiers au domicile du patient.",
          },
          {
            id: "pansements",
            name: "Pansements",
            description: "Réfection de pansements et surveillance locale.",
          },
          {
            id: "post-op",
            name: "Post-opératoire",
            description: "Accompagnement des soins après une intervention.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "Diplôme d’État d’infirmier",
            year: "2015",
          },
        ],
        seoDescription:
          "Leila Mansouri, infirmière à Casablanca. Soins à domicile et suivi post-opératoire sur Annuaire Santé.",
      },
      ar: {
        profession: "ممرضة",
        specialty: "الرعاية المنزلية",
        city: "الدار البيضاء",
        bio: "ممرضة في الدار البيضاء، تتدخل ليلى منصوري في المنزل للرعاية التمريضية وتغيير الضمادات والمتابعة بعد الاستشفاء.",
        experience: "10 سنوات من الرعاية التمريضية المنزلية",
        availability: "تدخلات منزلية خلال أيام الأسبوع حسب المنطقة والطلب.",
        interventionZones: ["الدار البيضاء", "المعاريف", "عين الشق"],
        languages: ["الفرنسية", "العربية"],
        services: [
          {
            id: "soins-domicile",
            name: "رعاية منزلية",
            description: "رعاية تمريضية في منزل المريض.",
          },
          {
            id: "pansements",
            name: "ضمادات",
            description: "تغيير الضمادات ومتابعة موضع الجرح.",
          },
          {
            id: "post-op",
            name: "بعد العملية",
            description: "مرافقة الرعاية بعد التدخل الجراحي.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "دبلوم دولة في التمريض",
            year: "2015",
          },
        ],
        seoDescription:
          "ليلى منصوري، ممرضة في الدار البيضاء. رعاية منزلية ومتابعة بعد العمليات على دليل الصحة.",
      },
      en: {
        profession: "Nurse",
        specialty: "Home care",
        city: "Casablanca",
        bio: "A nurse in Casablanca, Leila Mansouri provides home visits for nursing care, dressings, and follow-up after a hospital stay.",
        experience: "10 years of home nursing care",
        availability:
          "Home visits on weekdays, depending on the area and demand.",
        interventionZones: ["Casablanca", "Maarif", "Aïn Chock"],
        languages: ["French", "Arabic"],
        services: [
          {
            id: "soins-domicile",
            name: "Home care",
            description: "Nursing care at the patient’s home.",
          },
          {
            id: "pansements",
            name: "Dressings",
            description: "Dressing changes and local monitoring.",
          },
          {
            id: "post-op",
            name: "Post-operative care",
            description: "Support with care after a procedure.",
          },
        ],
        qualifications: [
          {
            id: "infirmier",
            title: "State nursing diploma",
            year: "2015",
          },
        ],
        seoDescription:
          "Leila Mansouri, nurse in Casablanca. Home care and post-operative follow-up on Annuaire Santé.",
      },
    },
  },
  {
    id: "pro_nadia_benjelloun",
    slug: resolveStableSlug({
      publishedSlug: "nadia-benjelloun",
      nextName: "Nadia Benjelloun",
    }),
    firstName: "Nadia",
    lastName: "Benjelloun",
    displayName: "Nadia Benjelloun",
    profileImage: {
      src: "/images/professionals/salma-bennani-portrait.jpg",
      alt: {
        fr: "Portrait de Nadia Benjelloun, auxiliaire de vie à Casablanca",
        ar: "صورة نادية بنجلون، مساعدة حياة في الدار البيضاء",
        en: "Portrait of Nadia Benjelloun, home care aide in Casablanca",
      },
    },
    verificationStatus: "identity_verified",
    citySlug: "casablanca",
    homeCareServiceSlugs: ["aide-personnes-agees", "auxiliaire-de-vie"],
    homeVisit: true,
    cabinetAvailable: false,
    previewAvailability: "this-week",
    phone: "+212522161718",
    lastUpdated: "2026-08-10",
    translations: {
      fr: {
        profession: "Auxiliaire de vie",
        specialty: "Aide à domicile",
        city: "Casablanca",
        bio: "Auxiliaire de vie à Casablanca, Nadia Benjelloun accompagne les personnes âgées dans les gestes du quotidien, à domicile.",
        experience: "7 ans d’accompagnement à domicile",
        availability: "Disponible cette semaine pour des interventions à domicile.",
        interventionZones: ["Casablanca", "Maarif", "Anfa"],
        languages: ["Français", "Arabe"],
        services: [
          {
            id: "aide-quotidien",
            name: "Aide au quotidien",
            description: "Accompagnement des gestes de la vie quotidienne.",
          },
          {
            id: "compagnie",
            name: "Présence et compagnie",
            description: "Présence rassurante et accompagnement à domicile.",
          },
          {
            id: "aide-personnes-agees",
            name: "Aide aux personnes âgées",
            description: "Soutien à domicile pour les personnes âgées.",
          },
        ],
        qualifications: [
          {
            id: "auxiliaire",
            title: "Formation d’auxiliaire de vie",
            year: "2019",
          },
        ],
        seoDescription:
          "Nadia Benjelloun, auxiliaire de vie à Casablanca. Aide aux personnes âgées à domicile sur Annuaire Santé.",
      },
      ar: {
        profession: "مساعدة حياة",
        specialty: "المساعدة المنزلية",
        city: "الدار البيضاء",
        bio: "مساعدة حياة في الدار البيضاء، ترافق نادية بنجلون كبار السن في أنشطة الحياة اليومية داخل المنزل.",
        experience: "7 سنوات من المرافقة المنزلية",
        availability: "متاحة هذا الأسبوع لتدخلات منزلية.",
        interventionZones: ["الدار البيضاء", "المعاريف", "أنفا"],
        languages: ["الفرنسية", "العربية"],
        services: [
          {
            id: "aide-quotidien",
            name: "مساعدة يومية",
            description: "مرافقة في أنشطة الحياة اليومية.",
          },
          {
            id: "compagnie",
            name: "حضور ومرافقة",
            description: "حضور مطمئن ومرافقة في المنزل.",
          },
          {
            id: "aide-personnes-agees",
            name: "مساعدة كبار السن",
            description: "دعم منزلي لكبار السن.",
          },
        ],
        qualifications: [
          {
            id: "auxiliaire",
            title: "تكوين مساعدة حياة",
            year: "2019",
          },
        ],
        seoDescription:
          "نادية بنجلون، مساعدة حياة في الدار البيضاء. مساعدة لكبار السن في المنزل على دليل الصحة.",
      },
      en: {
        profession: "Home care aide",
        specialty: "Home support",
        city: "Casablanca",
        bio: "A home care aide in Casablanca, Nadia Benjelloun supports older adults with everyday tasks, at home.",
        experience: "7 years of home support",
        availability: "Available this week for home visits.",
        interventionZones: ["Casablanca", "Maarif", "Anfa"],
        languages: ["French", "Arabic"],
        services: [
          {
            id: "aide-quotidien",
            name: "Everyday assistance",
            description: "Support with activities of daily living.",
          },
          {
            id: "compagnie",
            name: "Presence and companionship",
            description: "Reassuring presence and support at home.",
          },
          {
            id: "aide-personnes-agees",
            name: "Support for older adults",
            description: "Home support for older adults.",
          },
        ],
        qualifications: [
          {
            id: "auxiliaire",
            title: "Home care aide training",
            year: "2019",
          },
        ],
        seoDescription:
          "Nadia Benjelloun, home care aide in Casablanca. Support for older adults at home on Annuaire Santé.",
      },
    },
  },
] as const satisfies readonly ProfessionalProfile[];

const professionalsBySlug = new Map(
  PROFESSIONAL_PROFILES.map((professional) => [
    professional.slug,
    professional,
  ]),
);

export function listProfessionalProfiles(): readonly ProfessionalProfile[] {
  return PROFESSIONAL_PROFILES;
}

export function getProfessionalBySlug(
  slug: string,
): ProfessionalProfile | undefined {
  return professionalsBySlug.get(slug);
}

export function getLocalizedProfessional(
  professional: ProfessionalProfile,
  locale: AppLocale,
): LocalizedProfessionalCopy {
  return professional.translations[locale];
}

import { resolveStableSlug } from "@annuaire-sante/seo/slug";

import type { AppLocale } from "../i18n/locales.ts";
import type {
  EditorialAuthor,
  EditorialCategory,
  GuideArticle,
  GuidesQuery,
  GuidesQueryResult,
  LocalizedEditorialAuthor,
  LocalizedEditorialCategory,
  LocalizedGuideArticle,
} from "../domain/editorial.ts";

export const EDITORIAL_CATEGORIES: readonly EditorialCategory[] = [
  {
    id: "cat_guides",
    slug: "guides-conseils",
    translations: {
      fr: { name: "Guides & conseils" },
      ar: { name: "أدلة ونصائح" },
      en: { name: "Guides & Advice" },
    },
  },
  {
    id: "cat_professionnels",
    slug: "professionnels-de-sante",
    translations: {
      fr: { name: "Professionnels de santé" },
      ar: { name: "مهنيو الصحة" },
      en: { name: "Healthcare Professionals" },
    },
  },
  {
    id: "cat_materiel",
    slug: "materiel-medical",
    translations: {
      fr: { name: "Matériel médical" },
      ar: { name: "التجهيزات الطبية" },
      en: { name: "Medical Equipment" },
    },
  },
  {
    id: "cat_domicile",
    slug: "soins-a-domicile",
    translations: {
      fr: { name: "Soins à domicile" },
      ar: { name: "الرعاية المنزلية" },
      en: { name: "Home Care" },
    },
  },
  {
    id: "cat_seniors",
    slug: "aide-personnes-agees",
    translations: {
      fr: { name: "Aide aux personnes âgées" },
      ar: { name: "مساعدة كبار السن" },
      en: { name: "Elderly Care" },
    },
  },
  {
    id: "cat_mobilite",
    slug: "mobilite-handicap",
    translations: {
      fr: { name: "Mobilité & handicap" },
      ar: { name: "الحركة والإعاقة" },
      en: { name: "Mobility & Disability" },
    },
  },
  {
    id: "cat_oxygene",
    slug: "oxygene-respiration",
    translations: {
      fr: { name: "Oxygène & respiration" },
      ar: { name: "الأكسجين والتنفس" },
      en: { name: "Oxygen & Respiratory Care" },
    },
  },
  {
    id: "cat_reeducation",
    slug: "reeducation",
    translations: {
      fr: { name: "Rééducation" },
      ar: { name: "إعادة التأهيل" },
      en: { name: "Rehabilitation" },
    },
  },
  {
    id: "cat_actualites",
    slug: "actualites-secteur",
    translations: {
      fr: { name: "Actualités du secteur" },
      ar: { name: "أخبار القطاع" },
      en: { name: "Sector News" },
    },
  },
] as const;

export const EDITORIAL_AUTHORS: readonly EditorialAuthor[] = [
  {
    id: "author_salma_bennani",
    slug: resolveStableSlug({
      publishedSlug: "dr-salma-bennani",
      nextName: "Dr. Salma Bennani",
    }),
    displayName: "Dr. Salma Bennani",
    photo: { src: "/images/professionals/salma-bennani-portrait.jpg" },
    linkedProfessionalId: "pro_salma_bennani",
    verifiedAuthorStatus: "verified",
    translations: {
      fr: {
        professionalTitle: "Médecin généraliste",
        biography:
          "Médecin généraliste à Casablanca, Dr. Salma Bennani contribue à des contenus d’orientation et de prévention destinés au grand public.",
        expertiseAreas: [
          "Médecine générale",
          "Prévention",
          "Orientation des patients",
        ],
        photoAlt: "Portrait de Dr. Salma Bennani",
      },
      ar: {
        professionalTitle: "طبيبة عامة",
        biography:
          "طبيبة عامة في الدار البيضاء، تساهم الدكتورة سلمى بناني في محتوى توعوي ووقائي موجّه للعموم.",
        expertiseAreas: ["الطب العام", "الوقاية", "توجيه المرضى"],
        photoAlt: "صورة الدكتورة سلمى بناني",
      },
    },
  },
  {
    id: "author_equipe_annuaire",
    slug: resolveStableSlug({
      publishedSlug: "equipe-annuaire-sante",
      nextName: "Équipe Annuaire Santé",
    }),
    displayName: "Équipe Annuaire Santé",
    photo: { src: "/images/guides/lit-medicalise.jpg" },
    translations: {
      fr: {
        professionalTitle: "Rédaction Annuaire Santé",
        biography:
          "L’équipe éditoriale prépare des guides pratiques pour aider les familles à comparer les services et à identifier les bons interlocuteurs au Maroc.",
        expertiseAreas: [
          "Orientation santé",
          "Matériel médical",
          "Services à domicile",
        ],
        photoAlt: "Équipe éditoriale Annuaire Santé",
      },
      ar: {
        professionalTitle: "فريق تحرير دليل الصحة",
        biography:
          "يُعدّ فريق التحرير أدلة عملية لمساعدة الأسر على مقارنة الخدمات والوصول إلى الجهات المناسبة في المغرب.",
        expertiseAreas: [
          "التوجيه الصحي",
          "التجهيزات الطبية",
          "الخدمات المنزلية",
        ],
        photoAlt: "فريق تحرير دليل الصحة",
      },
    },
  },
] as const;

export const GUIDE_ARTICLES: readonly GuideArticle[] = [
  {
    id: "article_lit_medicalise",
    slug: resolveStableSlug({
      publishedSlug: "comment-choisir-lit-medicalise",
      nextName: "Comment choisir un lit médicalisé ?",
    }),
    status: "published",
    categoryId: "cat_materiel",
    authorId: "author_equipe_annuaire",
    publishedAt: "2026-07-08",
    updatedAt: "2026-08-24",
    readingTimeMinutes: 6,
    featured: true,
    relatedArticleIds: ["article_fauteuil_roulant", "article_retour_domicile"],
    relatedEntityLinks: [
      { id: "equipment_lit", kind: "equipment", primarySlug: "lit-medicalise" },
      {
        id: "equipment_lit_casa",
        kind: "equipment-city",
        primarySlug: "lit-medicalise",
        citySlug: "casablanca",
      },
    ],
    translations: {
      fr: {
        title: "Comment choisir un lit médicalisé ?",
        excerpt:
          "Les critères essentiels pour comparer un lit médicalisé, organiser son installation et choisir entre achat et location.",
        introduction:
          "Un lit médicalisé doit répondre à la situation de la personne, à l’espace disponible et aux conditions d’accompagnement. Cette grille de lecture aide à préparer les bonnes questions avant de contacter une entreprise spécialisée.",
        image: {
          src: "/images/guides/lit-medicalise.jpg",
          alt: "Lit médicalisé ajustable installé dans une chambre lumineuse",
        },
        seoTitle: "Comment choisir un lit médicalisé ? | Annuaire Santé",
        seoDescription:
          "Hauteur, barrières, dimensions, installation et location : les points à vérifier pour choisir un lit médicalisé au Maroc.",
        relatedEntityLabels: {
          equipment_lit: "Trouver un lit médicalisé",
          equipment_lit_casa: "Lits médicalisés à Casablanca",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "evaluer-les-besoins",
            text: "Commencer par évaluer les besoins",
          },
          {
            type: "paragraph",
            text: "La mobilité, la capacité à changer de position et l’aide disponible au quotidien orientent le choix. Un professionnel de santé peut préciser les contraintes fonctionnelles ; le fournisseur explique ensuite les modèles et conditions d’installation.",
          },
          {
            type: "callout",
            title: "À retenir",
            text: "Le guide informe et aide à comparer. Il ne remplace pas l’évaluation d’un professionnel de santé lorsque la situation le nécessite.",
          },
          {
            type: "heading",
            level: 2,
            id: "criteres-comparaison",
            text: "Comparer les critères pratiques",
          },
          {
            type: "table",
            caption: "Points à vérifier avant de choisir",
            columns: ["Critère", "Question utile"],
            rows: [
              [
                "Dimensions",
                "Le lit et ses accès tiennent-ils dans la pièce ?",
              ],
              ["Réglages", "Quelles positions sont motorisées ?"],
              [
                "Sécurité",
                "Les barrières et commandes conviennent-elles à l’usage prévu ?",
              ],
              [
                "Service",
                "Livraison, installation et reprise sont-elles incluses ?",
              ],
            ],
          },
          {
            type: "heading",
            level: 2,
            id: "achat-location",
            text: "Choisir entre achat et location",
          },
          {
            type: "paragraph",
            text: "La location peut convenir à un besoin temporaire et faciliter la reprise du matériel. L’achat peut être pertinent pour un usage durable. Comparez la durée, les frais de livraison, la maintenance et les accessoires réellement inclus.",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "Demander un devis détaillé",
              "Vérifier le délai de livraison",
              "Confirmer les conditions de maintenance",
              "Préparer un passage dégagé jusqu’à la chambre",
            ],
          },
        ],
      },
      ar: {
        title: "كيف تختار سريرًا طبيًا؟",
        excerpt:
          "معايير أساسية لمقارنة السرير الطبي وتنظيم تركيبه والاختيار بين الشراء والكراء.",
        introduction:
          "ينبغي أن يلائم السرير الطبي حالة الشخص والمساحة المتاحة وظروف المرافقة. يساعد هذا الدليل على تحضير الأسئلة المناسبة قبل التواصل مع مؤسسة متخصصة.",
        image: {
          src: "/images/guides/lit-medicalise.jpg",
          alt: "سرير طبي قابل للتعديل داخل غرفة مضيئة",
        },
        seoTitle: "كيف تختار سريرًا طبيًا؟ | دليل الصحة",
        seoDescription:
          "الارتفاع والحواجز والأبعاد والتركيب والكراء: نقاط يجب التحقق منها عند اختيار سرير طبي في المغرب.",
        relatedEntityLabels: {
          equipment_lit: "العثور على سرير طبي",
          equipment_lit_casa: "أسرة طبية في الدار البيضاء",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "evaluer-les-besoins",
            text: "ابدأ بتقييم الاحتياجات",
          },
          {
            type: "paragraph",
            text: "تؤثر القدرة على الحركة وتغيير الوضعية والمساعدة المتاحة يوميًا في الاختيار. يمكن لمهني الصحة توضيح القيود الوظيفية، ثم تشرح المؤسسة الموردة النماذج وشروط التركيب.",
          },
          {
            type: "callout",
            title: "تذكير",
            text: "يقدّم هذا الدليل معلومات للمقارنة ولا يعوّض تقييم مهني الصحة عند الحاجة.",
          },
          {
            type: "heading",
            level: 2,
            id: "criteres-comparaison",
            text: "قارن المعايير العملية",
          },
          {
            type: "table",
            caption: "نقاط للتحقق قبل الاختيار",
            columns: ["المعيار", "سؤال مفيد"],
            rows: [
              ["الأبعاد", "هل يناسب السرير وممراته مساحة الغرفة؟"],
              ["الضبط", "ما الوضعيات التي تعمل بمحرك؟"],
              ["السلامة", "هل الحواجز وأزرار التحكم مناسبة؟"],
              ["الخدمة", "هل تشمل التوصيل والتركيب والاسترجاع؟"],
            ],
          },
          {
            type: "heading",
            level: 2,
            id: "achat-location",
            text: "الاختيار بين الشراء والكراء",
          },
          {
            type: "paragraph",
            text: "قد يناسب الكراء الحاجة المؤقتة ويسهّل استرجاع المعدات، بينما قد يكون الشراء مناسبًا للاستعمال الطويل. قارن المدة والتوصيل والصيانة والملحقات المشمولة.",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "اطلب عرض سعر مفصلًا",
              "تحقق من أجل التوصيل",
              "أكد شروط الصيانة",
              "حضّر ممرًا واضحًا إلى الغرفة",
            ],
          },
        ],
      },
    },
  },
  {
    id: "article_professionnel_domicile",
    slug: resolveStableSlug({
      publishedSlug: "comment-choisir-professionnel-sante-domicile",
      nextName: "Comment choisir un professionnel de santé à domicile ?",
    }),
    status: "published",
    categoryId: "cat_domicile",
    authorId: "author_salma_bennani",
    publishedAt: "2026-07-19",
    updatedAt: "2026-08-20",
    readingTimeMinutes: 5,
    featured: false,
    relatedArticleIds: ["article_retour_domicile"],
    relatedEntityLinks: [
      {
        id: "home_nurse",
        kind: "home-care-service",
        primarySlug: "infirmier-a-domicile",
      },
      { id: "specialty_nurse", kind: "specialty", primarySlug: "infirmier" },
    ],
    translations: {
      fr: {
        title: "Comment choisir un professionnel de santé à domicile ?",
        excerpt:
          "Qualifications, zone d’intervention, disponibilité et coordination : les vérifications utiles avant une intervention à domicile.",
        introduction:
          "Faire intervenir un professionnel à domicile demande de clarifier le besoin, la fréquence et le cadre de l’intervention. Quelques vérifications simples permettent d’échanger plus efficacement.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "Professionnelle de santé prenant la tension d’une patiente à domicile",
        },
        seoTitle:
          "Choisir un professionnel de santé à domicile | Annuaire Santé",
        seoDescription:
          "Qualifications, disponibilité et zone d’intervention : les points à vérifier pour choisir un professionnel de santé à domicile au Maroc.",
        relatedEntityLabels: {
          home_nurse: "Trouver un infirmier à domicile",
          specialty_nurse: "Voir les infirmiers référencés",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "clarifier-besoin",
            text: "Clarifier le besoin avant la recherche",
          },
          {
            type: "paragraph",
            text: "Notez le type d’intervention attendu, la fréquence, l’adresse et les contraintes horaires. Pour un acte prescrit, préparez les documents utiles sans les envoyer à des interlocuteurs non vérifiés.",
          },
          {
            type: "heading",
            level: 2,
            id: "verifications",
            text: "Vérifier les informations essentielles",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "Identité et qualification déclarée",
              "Zone et horaires d’intervention",
              "Organisation en cas d’indisponibilité",
              "Tarifs et modalités expliqués avant la visite",
              "Coordination avec le prescripteur lorsque nécessaire",
            ],
          },
          {
            type: "heading",
            level: 2,
            id: "premier-echange",
            text: "Préparer le premier échange",
          },
          {
            type: "paragraph",
            text: "Un échange clair doit permettre de comprendre ce qui sera réalisé, à quel moment et dans quelles limites. En cas d’urgence médicale, contactez les services d’urgence plutôt qu’un annuaire.",
          },
        ],
      },
      ar: {
        title: "كيف تختار مهني صحة للرعاية المنزلية؟",
        excerpt:
          "المؤهلات ومنطقة التدخل والتوفر والتنسيق: نقاط مفيدة قبل أي تدخل منزلي.",
        introduction:
          "يتطلب تدخل مهني في المنزل توضيح الحاجة والتكرار وإطار الخدمة. تساعد بعض التحققات البسيطة على تواصل أكثر فعالية.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "مهنية صحة تقيس ضغط مريضة في المنزل",
        },
        seoTitle: "اختيار مهني صحة للرعاية المنزلية | دليل الصحة",
        seoDescription:
          "المؤهلات والتوفر ومنطقة التدخل: نقاط للتحقق عند اختيار مهني صحة للرعاية المنزلية في المغرب.",
        relatedEntityLabels: {
          home_nurse: "العثور على ممرض منزلي",
          specialty_nurse: "عرض الممرضين المدرجين",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "clarifier-besoin",
            text: "وضّح الحاجة قبل البحث",
          },
          {
            type: "paragraph",
            text: "دوّن نوع التدخل المطلوب وتكراره والعنوان والقيود الزمنية. إذا كان التدخل بوصفة، حضّر الوثائق الضرورية دون إرسالها إلى جهات غير موثوقة.",
          },
          {
            type: "heading",
            level: 2,
            id: "verifications",
            text: "تحقق من المعلومات الأساسية",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "الهوية والمؤهل المصرح به",
              "منطقة وأوقات التدخل",
              "التنظيم عند عدم التوفر",
              "توضيح السعر قبل الزيارة",
              "التنسيق مع الجهة الواصفة عند الحاجة",
            ],
          },
          {
            type: "heading",
            level: 2,
            id: "premier-echange",
            text: "حضّر التواصل الأول",
          },
          {
            type: "paragraph",
            text: "ينبغي أن يوضح التواصل ما سيتم القيام به وموعده وحدوده. في حالة الطوارئ الطبية، اتصل بخدمات الطوارئ بدل الاعتماد على الدليل.",
          },
        ],
      },
    },
  },
  {
    id: "article_fauteuil_roulant",
    slug: resolveStableSlug({
      publishedSlug: "location-ou-achat-fauteuil-roulant",
      nextName: "Location ou achat d’un fauteuil roulant ?",
    }),
    status: "published",
    categoryId: "cat_mobilite",
    authorId: "author_equipe_annuaire",
    publishedAt: "2026-08-02",
    updatedAt: "2026-08-23",
    readingTimeMinutes: 4,
    featured: false,
    relatedArticleIds: ["article_lit_medicalise"],
    relatedEntityLinks: [
      {
        id: "equipment_wheelchair",
        kind: "equipment",
        primarySlug: "fauteuil-roulant",
      },
    ],
    translations: {
      fr: {
        title: "Location ou achat d’un fauteuil roulant ?",
        excerpt:
          "Durée d’utilisation, réglages, entretien et budget : une méthode simple pour comparer location et achat.",
        introduction:
          "Le bon choix dépend moins du prix affiché que de la durée d’usage, des réglages nécessaires et des services inclus. Commencez par définir le contexte d’utilisation.",
        image: {
          src: "/images/guides/fauteuil-roulant.jpg",
          alt: "Fauteuil roulant manuel dans un intérieur lumineux",
        },
        seoTitle: "Location ou achat d’un fauteuil roulant ? | Annuaire Santé",
        seoDescription:
          "Comparez location et achat d’un fauteuil roulant selon la durée, les réglages, l’entretien et les services inclus.",
        relatedEntityLabels: {
          equipment_wheelchair: "Trouver un fauteuil roulant",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "usage",
            text: "Définir l’usage prévu",
          },
          {
            type: "paragraph",
            text: "Distinguez un besoin ponctuel d’un usage quotidien durable. Pensez aussi aux déplacements, aux portes, au véhicule et à la personne qui accompagnera éventuellement l’utilisateur.",
          },
          {
            type: "heading",
            level: 2,
            id: "comparer",
            text: "Comparer le coût complet",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "Durée minimale de location",
              "Caution et livraison",
              "Réglages et accessoires",
              "Entretien et remplacement",
              "Conditions de reprise",
            ],
          },
          {
            type: "callout",
            title: "Essayage",
            text: "Lorsque c’est possible, demandez comment vérifier l’assise, la largeur et les réglages avant de vous engager.",
          },
        ],
      },
      ar: {
        title: "كراء أم شراء كرسي متحرك؟",
        excerpt:
          "مدة الاستعمال والضبط والصيانة والميزانية: طريقة بسيطة للمقارنة بين الكراء والشراء.",
        introduction:
          "يتوقف الاختيار على مدة الاستعمال والضبط والخدمات المشمولة أكثر من السعر المعروض وحده. ابدأ بتحديد سياق الاستخدام.",
        image: {
          src: "/images/guides/fauteuil-roulant.jpg",
          alt: "كرسي متحرك يدوي داخل فضاء مضيء",
        },
        seoTitle: "كراء أم شراء كرسي متحرك؟ | دليل الصحة",
        seoDescription:
          "قارن بين كراء وشراء كرسي متحرك حسب المدة والضبط والصيانة والخدمات المشمولة.",
        relatedEntityLabels: { equipment_wheelchair: "العثور على كرسي متحرك" },
        body: [
          {
            type: "heading",
            level: 2,
            id: "usage",
            text: "حدّد الاستعمال المتوقع",
          },
          {
            type: "paragraph",
            text: "ميّز بين الحاجة المؤقتة والاستعمال اليومي الطويل، وفكّر في التنقل والأبواب والسيارة والشخص الذي قد يرافق المستخدم.",
          },
          {
            type: "heading",
            level: 2,
            id: "comparer",
            text: "قارن التكلفة الكاملة",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "المدة الدنيا للكراء",
              "الضمان والتوصيل",
              "الضبط والملحقات",
              "الصيانة والاستبدال",
              "شروط الاسترجاع",
            ],
          },
          {
            type: "callout",
            title: "التجربة",
            text: "إذا أمكن، اسأل عن طريقة التحقق من المقعد والعرض والضبط قبل الالتزام.",
          },
        ],
      },
    },
  },
  {
    id: "article_oxygene_domicile",
    slug: resolveStableSlug({
      publishedSlug: "bien-choisir-fournisseur-oxygene-domicile",
      nextName: "Bien choisir un fournisseur d’oxygène à domicile",
    }),
    status: "published",
    categoryId: "cat_oxygene",
    authorId: "author_equipe_annuaire",
    publishedAt: "2026-08-09",
    updatedAt: "2026-08-21",
    readingTimeMinutes: 5,
    featured: false,
    relatedArticleIds: ["article_retour_domicile"],
    relatedEntityLinks: [
      {
        id: "equipment_oxygen",
        kind: "equipment",
        primarySlug: "concentrateur-oxygene",
      },
    ],
    translations: {
      fr: {
        title: "Bien choisir un fournisseur d’oxygène à domicile",
        excerpt:
          "Disponibilité, installation, maintenance et continuité du service : les questions à poser à un fournisseur.",
        introduction:
          "L’oxygène à domicile relève d’une prescription et d’un suivi médical. L’annuaire aide à identifier des fournisseurs ; il ne détermine ni l’équipement ni le débit à utiliser.",
        image: {
          src: "/images/companies/oxycare-maroc-cover.jpg",
          alt: "Équipement respiratoire présenté dans un espace de matériel médical",
        },
        seoTitle:
          "Choisir un fournisseur d’oxygène à domicile | Annuaire Santé",
        seoDescription:
          "Installation, disponibilité et maintenance : les questions utiles pour comparer des fournisseurs d’oxygène à domicile au Maroc.",
        relatedEntityLabels: {
          equipment_oxygen: "Trouver un concentrateur d’oxygène",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "prescription",
            text: "Partir de la prescription",
          },
          {
            type: "paragraph",
            text: "Le fournisseur doit pouvoir expliquer la livraison, l’installation et l’assistance autour de l’équipement prescrit. Toute question clinique sur le débit ou la durée d’utilisation doit être adressée au professionnel qui suit la personne.",
          },
          {
            type: "heading",
            level: 2,
            id: "service",
            text: "Évaluer le service proposé",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "Délai de mise à disposition",
              "Explication du fonctionnement",
              "Maintenance et numéro d’assistance",
              "Solution prévue en cas de panne",
              "Consignes de sécurité documentées",
            ],
          },
          {
            type: "callout",
            title: "Urgence",
            text: "Une difficulté respiratoire aiguë nécessite de contacter les services d’urgence. Ne modifiez pas un réglage prescrit à partir d’un article en ligne.",
          },
        ],
      },
      ar: {
        title: "كيف تختار مورّد الأكسجين المنزلي؟",
        excerpt:
          "التوفر والتركيب والصيانة واستمرارية الخدمة: أسئلة ينبغي طرحها على المورّد.",
        introduction:
          "يتطلب الأكسجين المنزلي وصفة ومتابعة طبية. يساعد الدليل على العثور على مورّدين ولا يحدد الجهاز أو التدفق الواجب استعماله.",
        image: {
          src: "/images/companies/oxycare-maroc-cover.jpg",
          alt: "معدات تنفسية معروضة في فضاء للتجهيزات الطبية",
        },
        seoTitle: "اختيار مورّد الأكسجين المنزلي | دليل الصحة",
        seoDescription:
          "التركيب والتوفر والصيانة: أسئلة مفيدة لمقارنة مورّدي الأكسجين المنزلي في المغرب.",
        relatedEntityLabels: { equipment_oxygen: "العثور على مكثف أكسجين" },
        body: [
          {
            type: "heading",
            level: 2,
            id: "prescription",
            text: "ابدأ من الوصفة",
          },
          {
            type: "paragraph",
            text: "ينبغي أن يشرح المورّد التوصيل والتركيب والمساعدة المتعلقة بالجهاز الموصوف. أما الأسئلة السريرية حول التدفق أو مدة الاستخدام فتوجّه إلى المهني المتابع.",
          },
          {
            type: "heading",
            level: 2,
            id: "service",
            text: "قيّم الخدمة المقترحة",
          },
          {
            type: "list",
            style: "unordered",
            items: [
              "أجل توفير الجهاز",
              "شرح طريقة العمل",
              "الصيانة ورقم المساعدة",
              "حل بديل عند العطل",
              "تعليمات سلامة موثقة",
            ],
          },
          {
            type: "callout",
            title: "حالة طارئة",
            text: "تتطلب صعوبة التنفس الحادة الاتصال بالطوارئ. لا تغيّر إعدادًا موصوفًا استنادًا إلى مقال على الإنترنت.",
          },
        ],
      },
    },
  },
  {
    id: "article_retour_domicile",
    slug: resolveStableSlug({
      publishedSlug: "preparer-retour-domicile-apres-hospitalisation",
      nextName: "Préparer le retour à domicile après une hospitalisation",
    }),
    status: "published",
    categoryId: "cat_seniors",
    authorId: "author_salma_bennani",
    publishedAt: "2026-08-16",
    updatedAt: "2026-08-25",
    readingTimeMinutes: 6,
    featured: false,
    relatedArticleIds: [
      "article_professionnel_domicile",
      "article_lit_medicalise",
    ],
    relatedEntityLinks: [
      {
        id: "home_postop",
        kind: "home-care-service",
        primarySlug: "accompagnement-post-operatoire",
      },
    ],
    translations: {
      fr: {
        title: "Préparer le retour à domicile après une hospitalisation",
        excerpt:
          "Un repère pratique pour organiser les rendez-vous, l’aide quotidienne, le matériel et les contacts utiles avant le retour.",
        introduction:
          "Anticiper quelques points avec l’équipe soignante et les proches facilite l’organisation du retour. Les besoins varient : utilisez cette liste comme support de discussion, pas comme plan de soins personnalisé.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "Professionnelle de santé accompagnant une personne à domicile",
        },
        seoTitle:
          "Préparer le retour à domicile après hospitalisation | Annuaire Santé",
        seoDescription:
          "Rendez-vous, aide, matériel et contacts : une liste pratique pour préparer le retour à domicile après une hospitalisation.",
        relatedEntityLabels: {
          home_postop: "Trouver un accompagnement post-opératoire",
        },
        body: [
          {
            type: "heading",
            level: 2,
            id: "avant-sortie",
            text: "Avant la sortie",
          },
          {
            type: "list",
            style: "ordered",
            items: [
              "Identifier les rendez-vous et ordonnances",
              "Noter les contacts à appeler en cas de question",
              "Vérifier les déplacements et l’accès au logement",
              "Organiser l’aide des proches ou des intervenants",
            ],
          },
          {
            type: "heading",
            level: 2,
            id: "logement",
            text: "Préparer le logement",
          },
          {
            type: "paragraph",
            text: "Dégagez les passages et placez les objets utiles à portée. Si du matériel est prévu, confirmez ses dimensions et son délai de livraison avant le retour.",
          },
          {
            type: "heading",
            level: 2,
            id: "coordination",
            text: "Garder une coordination simple",
          },
          {
            type: "paragraph",
            text: "Une liste partagée des rendez-vous, intervenants et numéros utiles limite les oublis. Demandez à qui signaler un changement de situation et quels signes nécessitent un avis rapide.",
          },
        ],
      },
      ar: {
        title: "الاستعداد للعودة إلى المنزل بعد الاستشفاء",
        excerpt:
          "مرجع عملي لتنظيم المواعيد والمساعدة اليومية والمعدات والاتصالات المفيدة قبل العودة.",
        introduction:
          "يسهّل تحضير بعض النقاط مع الفريق المعالج والأسرة تنظيم العودة. تختلف الاحتياجات، لذا استعمل هذه القائمة للنقاش لا كخطة رعاية شخصية.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "مهنية صحة ترافق شخصًا في المنزل",
        },
        seoTitle: "الاستعداد للعودة إلى المنزل بعد الاستشفاء | دليل الصحة",
        seoDescription:
          "المواعيد والمساعدة والمعدات والاتصالات: قائمة عملية لتحضير العودة إلى المنزل بعد الاستشفاء.",
        relatedEntityLabels: { home_postop: "العثور على مرافقة بعد العملية" },
        body: [
          {
            type: "heading",
            level: 2,
            id: "avant-sortie",
            text: "قبل المغادرة",
          },
          {
            type: "list",
            style: "ordered",
            items: [
              "تحديد المواعيد والوصفات",
              "تدوين جهات الاتصال عند وجود سؤال",
              "التحقق من التنقل والوصول إلى المنزل",
              "تنظيم مساعدة الأسرة أو المتدخلين",
            ],
          },
          { type: "heading", level: 2, id: "logement", text: "تهيئة المنزل" },
          {
            type: "paragraph",
            text: "أخلِ الممرات وضع الأشياء المفيدة في المتناول. إذا كانت هناك معدات، أكد أبعادها وموعد توصيلها قبل العودة.",
          },
          {
            type: "heading",
            level: 2,
            id: "coordination",
            text: "حافظ على تنسيق بسيط",
          },
          {
            type: "paragraph",
            text: "تساعد قائمة مشتركة للمواعيد والمتدخلين والأرقام المهمة على تفادي النسيان. اسأل عن الجهة التي ينبغي إبلاغها عند تغير الحالة وعن العلامات التي تستدعي رأيًا سريعًا.",
          },
        ],
      },
    },
  },
  {
    id: "article_draft_reeducation",
    slug: "preparer-seance-reeducation-domicile",
    status: "draft",
    categoryId: "cat_reeducation",
    authorId: "author_equipe_annuaire",
    updatedAt: "2026-08-26",
    readingTimeMinutes: 4,
    featured: false,
    relatedArticleIds: [],
    relatedEntityLinks: [],
    translations: {
      fr: {
        title: "Préparer une séance de rééducation à domicile",
        excerpt: "Contenu en préparation.",
        introduction: "Contenu éditorial non publié.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "Séance de santé à domicile",
        },
        relatedEntityLabels: {},
        seoTitle: "Préparer une séance de rééducation",
        seoDescription: "Contenu en préparation.",
        body: [],
      },
      ar: {
        title: "الاستعداد لجلسة إعادة تأهيل منزلية",
        excerpt: "محتوى قيد الإعداد.",
        introduction: "محتوى تحريري غير منشور.",
        image: {
          src: "/images/guides/professionnel-domicile.jpg",
          alt: "جلسة صحية منزلية",
        },
        relatedEntityLabels: {},
        seoTitle: "الاستعداد لجلسة إعادة تأهيل",
        seoDescription: "محتوى قيد الإعداد.",
        body: [],
      },
    },
  },
] as const;

const categoriesById = new Map(
  EDITORIAL_CATEGORIES.map((category) => [category.id, category]),
);
const articlesBySlug = new Map(
  GUIDE_ARTICLES.map((article) => [article.slug, article]),
);
const articlesById = new Map(
  GUIDE_ARTICLES.map((article) => [article.id, article]),
);
const authorsById = new Map(
  EDITORIAL_AUTHORS.map((author) => [author.id, author]),
);
const authorsBySlug = new Map(
  EDITORIAL_AUTHORS.map((author) => [author.slug, author]),
);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

function encodeCursor(offset: number): string {
  return `guides_${offset.toString(36)}`;
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith("guides_")) return 0;
  const offset = Number.parseInt(cursor.slice("guides_".length), 36);
  return Number.isFinite(offset) && offset >= 0 ? offset : 0;
}

function hasLocaleCopy<T>(
  translations: { readonly fr: T; readonly ar: T; readonly en?: T },
  locale: AppLocale,
): boolean {
  return translations[locale] !== undefined;
}

export function listArticleLocales(slug: string): AppLocale[] {
  const article = articlesBySlug.get(slug);
  if (!article || article.status !== "published") return [];
  return (["fr", "ar", "en"] as const).filter((locale) =>
    hasLocaleCopy(article.translations, locale),
  );
}

export function listAuthorLocales(slug: string): AppLocale[] {
  const author = authorsBySlug.get(slug);
  if (!author) return [];
  return (["fr", "ar", "en"] as const).filter((locale) =>
    hasLocaleCopy(author.translations, locale),
  );
}

export function localizeCategory(
  category: EditorialCategory,
  locale: AppLocale,
): LocalizedEditorialCategory {
  return {
    id: category.id,
    slug: category.slug,
    name: category.translations[locale].name,
  };
}

export function localizeArticle(
  article: GuideArticle,
  locale: AppLocale,
): LocalizedGuideArticle {
  const copy = article.translations[locale];
  if (!copy) {
    throw new Error(`Missing ${locale} editorial translation for ${article.slug}`);
  }
  const category = categoriesById.get(article.categoryId);
  if (!category)
    throw new Error(`Unknown editorial category: ${article.categoryId}`);
  return {
    ...article,
    ...copy,
    category: localizeCategory(category, locale),
  };
}

export function localizeAuthor(
  author: EditorialAuthor,
  locale: AppLocale,
): LocalizedEditorialAuthor {
  const copy = author.translations[locale];
  if (!copy) {
    throw new Error(`Missing ${locale} editorial translation for ${author.slug}`);
  }
  return { ...author, ...copy };
}

export function getPublishedArticleBySlug(
  slug: string,
  locale: AppLocale,
): LocalizedGuideArticle | undefined {
  const article = articlesBySlug.get(slug);
  if (article?.status !== "published") return undefined;
  if (!hasLocaleCopy(article.translations, locale)) return undefined;
  return localizeArticle(article, locale);
}

export function getFeaturedArticle(
  locale: AppLocale,
): LocalizedGuideArticle | undefined {
  const article = GUIDE_ARTICLES.find(
    (item) =>
      item.status === "published" &&
      item.featured &&
      hasLocaleCopy(item.translations, locale),
  );
  return article ? localizeArticle(article, locale) : undefined;
}

export function getAuthorById(
  id: string,
  locale: AppLocale,
): LocalizedEditorialAuthor | undefined {
  const author = authorsById.get(id);
  if (!author || !hasLocaleCopy(author.translations, locale)) return undefined;
  return localizeAuthor(author, locale);
}

export function getAuthorBySlug(
  slug: string,
  locale: AppLocale,
): LocalizedEditorialAuthor | undefined {
  const author = authorsBySlug.get(slug);
  if (!author || !hasLocaleCopy(author.translations, locale)) return undefined;
  return localizeAuthor(author, locale);
}

export function listPublishedArticlesByAuthor(
  authorId: string,
  locale: AppLocale,
): LocalizedGuideArticle[] {
  return GUIDE_ARTICLES.filter(
    (article) =>
      article.status === "published" &&
      article.authorId === authorId &&
      hasLocaleCopy(article.translations, locale),
  )
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .map((article) => localizeArticle(article, locale));
}

export function listRelatedArticles(
  article: LocalizedGuideArticle,
  locale: AppLocale,
): LocalizedGuideArticle[] {
  return article.relatedArticleIds
    .flatMap((id) => {
      const related = articlesById.get(id);
      return related?.status === "published" &&
        hasLocaleCopy(related.translations, locale)
        ? [localizeArticle(related, locale)]
        : [];
    })
    .slice(0, 3);
}

export function queryPublishedGuides(query: GuidesQuery): GuidesQueryResult {
  const normalizedQuery = query.query ? normalize(query.query.trim()) : "";
  const published = GUIDE_ARTICLES.filter((article) => {
    if (article.status !== "published") return false;
    const copy = article.translations[query.locale];
    if (!copy) return false;
    if (query.excludeFeatured && article.featured) return false;
    const category = categoriesById.get(article.categoryId);
    if (query.category && category?.slug !== query.category) return false;
    if (!normalizedQuery) return true;
    return normalize(
      `${copy.title} ${copy.excerpt} ${category?.translations[query.locale].name ?? ""}`,
    ).includes(normalizedQuery);
  }).sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  const requestedOffset = decodeCursor(query.cursor);
  const offset = Math.min(requestedOffset, Math.max(0, published.length - 1));
  const items = published
    .slice(offset, offset + query.limit)
    .map((article) => localizeArticle(article, query.locale));
  const nextOffset = offset + items.length;
  const previousOffset = Math.max(0, offset - query.limit);

  return {
    items,
    total: published.length,
    pageInfo: {
      cursor: offset > 0 ? encodeCursor(offset) : null,
      nextCursor:
        nextOffset < published.length ? encodeCursor(nextOffset) : null,
      previousCursor: offset > 0 ? encodeCursor(previousOffset) : null,
      hasNextPage: nextOffset < published.length,
      hasPreviousPage: offset > 0,
    },
  };
}

export function listLocalizedCategories(
  locale: AppLocale,
): LocalizedEditorialCategory[] {
  return EDITORIAL_CATEGORIES.map((category) =>
    localizeCategory(category, locale),
  );
}

export function listIndexableAuthors(
  locale: AppLocale,
): LocalizedEditorialAuthor[] {
  return EDITORIAL_AUTHORS.filter(
    (author) => listPublishedArticlesByAuthor(author.id, locale).length > 0,
  ).map((author) => localizeAuthor(author, locale));
}

export function listPublishedArticles(
  locale: AppLocale,
): LocalizedGuideArticle[] {
  return GUIDE_ARTICLES.filter(
    (article) =>
      article.status === "published" &&
      hasLocaleCopy(article.translations, locale),
  ).map((article) => localizeArticle(article, locale));
}

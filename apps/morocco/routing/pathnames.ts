export const pathnames = {
  home: "/",
  professionalsHub: "/professionnels-de-sante",
  /** Professions have no page of their own: they filter the professionals hub. */
  profession: (professionSlug: string) =>
    `/professionnels-de-sante?profession=${professionSlug}`,
  specialty: (specialtySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}`,
  specialtyCity: (specialtySlug: string, citySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}/${citySlug}`,
  professional: (slug: string) => `/professionnel/${slug}`,
  companiesHub: "/entreprises",
  companyCategory: (categorySlug: string) => `/entreprises/${categorySlug}`,
  companyCategoryCity: (categorySlug: string, citySlug: string) =>
    `/entreprises/${categorySlug}/${citySlug}`,
  company: (slug: string) => `/entreprise/${slug}`,
  companyProduct: (slug: string, productSlug: string) =>
    `/entreprise/${slug}/materiel/${productSlug}`,
  equipmentHub: "/materiel-medical",
  equipment: (productSlug: string) => `/materiel-medical/${productSlug}`,
  equipmentCity: (productSlug: string, citySlug: string) =>
    `/materiel-medical/${productSlug}/${citySlug}`,
  homeCareHub: "/services-a-domicile",
  homeCareService: (serviceSlug: string) =>
    `/services-a-domicile/${serviceSlug}`,
  homeCareServiceCity: (serviceSlug: string, citySlug: string) =>
    `/services-a-domicile/${serviceSlug}/${citySlug}`,
  citiesHub: "/villes",
  city: (citySlug: string) => `/villes/${citySlug}`,
  guidesHub: "/guides",
  guide: (slug: string) => `/guides/${slug}`,
  author: (slug: string) => `/auteurs/${slug}`,
  search: "/recherche",
  about: "/a-propos",
  contact: "/contact",
  legalNotice: "/mentions-legales",
  privacyNotice: "/confidentialite",
  termsOfUse: "/conditions-utilisation",
  cookiePolicy: "/cookies",
  signIn: "/connexion",
  companyInvitation: "/invitation",
  workspaceHome: "/espace",
  workspaceAccount: "/espace/compte",
  workspaceOnboarding: "/espace/onboarding",
  workspaceClaims: "/espace/revendications",
  workspaceAdminClaims: "/espace/admin/revendications",
  workspaceAdminVerification: "/espace/admin/verification",
  workspaceAdminProfessionals: "/espace/admin/professionnels",
  workspaceAdminProfessionalDetail: (slug: string) =>
    `/espace/admin/professionnels/${slug}`,
  workspaceAdminCompanies: "/espace/admin/entreprises",
  workspaceAdminLeads: "/espace/admin/leads",
  workspaceAdminRequests: "/espace/admin/demandes",
  workspaceAdminImport: "/espace/admin/import",
  workspaceAdminQuality: "/espace/admin/qualite",
  workspaceAdminUsers: "/espace/admin/utilisateurs",
  workspaceAdminRequestDetail: (requestId: string) =>
    `/espace/admin/demandes/${encodeURIComponent(requestId)}`,
  professionalRequest: (slug: string) => `/professionnel/${slug}/demande`,
  companyRequest: (slug: string) => `/entreprise/${slug}/demande`,
  workspaceAdminGeography: "/espace/admin/geographie",
  workspaceAdminTaxonomies: "/espace/admin/taxonomies",
  workspaceAdminTeam: "/espace/admin/equipe",
  workspaceAdminAccount: "/espace/admin/compte",
  workspaceAdminCompanyDetail: (slug: string) =>
    `/espace/admin/entreprises/${slug}`,
  workspaceAdminActivity: "/espace/admin/activite",
  workspaceAdminActivityDetail: (eventId: string) =>
    `/espace/admin/activite/${encodeURIComponent(eventId)}`,
  studio: "/studio",
  studioContent: "/studio/contenus",
  studioContentNew: "/studio/contenus/nouveau",
  studioContentEditor: (slug: string) => `/studio/contenus/${slug}`,
  studioReview: "/studio/revision",
  studioPillars: "/studio/piliers",
  studioMedia: "/studio/media",
  studioAuthors: "/studio/auteurs",
  studioCategories: "/studio/categories",
  workspaceProfessional: (slug: string) => `/espace/professionnel/${slug}`,
  workspaceProfessionalMembers: (slug: string) => `/espace/professionnel/${slug}/members`,
  workspaceProfessionalLeads: (slug: string) =>
    `/espace/professionnel/${slug}/leads`,
  workspaceProfessionalLead: (slug: string, leadId: string) =>
    `/espace/professionnel/${slug}/leads/${leadId}`,
  workspaceCompany: (slug: string) => `/espace/entreprise/${slug}`,
  workspaceCompanyMembers: (slug: string) => `/espace/entreprise/${slug}/members`,
  workspaceCompanyLeads: (slug: string) =>
    `/espace/entreprise/${slug}/leads`,
  workspaceCompanyLead: (slug: string, leadId: string) =>
    `/espace/entreprise/${slug}/leads/${leadId}`,
  workspace: {
    visitor: "/espace",
    professional: "/espace",
    company: "/espace",
    admin: "/espace/admin",
    claims: "/espace/revendications",
    adminClaims: "/espace/admin/revendications",
    adminVerification: "/espace/admin/verification",
    adminProfessionals: "/espace/admin/professionnels",
  },
} as const;

export function isWorkspacePathname(pathname: string) {
  return (
    pathname === pathnames.workspaceHome ||
    pathname.startsWith(`${pathnames.workspaceHome}/`)
  );
}

export function isStudioPathname(pathname: string) {
  return pathname === pathnames.studio || pathname.startsWith(`${pathnames.studio}/`);
}

export function pathnameWithoutLocalePrefix(pathname: string) {
  return pathname.replace(/^\/(fr|ar|en)(?=\/|$)/, "") || "/";
}

export function shouldOmitPublicAlternateLinks(pathname: string) {
  const path = pathnameWithoutLocalePrefix(pathname);
  return (
    path === pathnames.signIn ||
    path === pathnames.companyInvitation ||
    isWorkspacePathname(path) ||
    isStudioPathname(path) ||
    /^\/(professionnel|entreprise)\/[^/]+\/demande\/?$/.test(path) ||
    /^\/guides\/[^/]+\/?$/.test(path) ||
    /^\/auteurs\/[^/]+\/?$/.test(path)
  );
}

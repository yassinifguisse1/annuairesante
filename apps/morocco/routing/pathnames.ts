export const pathnames = {
  home: "/",
  professionalsHub: "/professionnels-de-sante",
  specialty: (specialtySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}`,
  specialtyCity: (specialtySlug: string, citySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}/${citySlug}`,
  professional: (slug: string) => `/professionnel/${slug}`,
  companiesHub: "/entreprises",
  company: (slug: string) => `/entreprise/${slug}`,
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
  signIn: "/connexion",
  workspaceHome: "/espace",
  workspaceAccount: "/espace/compte",
  workspaceOnboarding: "/espace/onboarding",
  workspaceClaims: "/espace/revendications",
  workspaceAdminClaims: "/espace/admin/revendications",
  workspaceAdminVerification: "/espace/admin/verification",
  workspaceAdminProfessionals: "/espace/admin/professionnels",
  workspaceAdminProfessional: (slug: string) =>
    `/espace/admin/professionnels/${slug}`,
  workspaceAdminCompanies: "/espace/admin/entreprises",
  workspaceAdminCompany: (slug: string) =>
    `/espace/admin/entreprises/${slug}`,
  workspaceAdminLeads: "/espace/admin/leads",
  workspaceAdminGeography: "/espace/admin/geographie",
  workspaceAdminTaxonomies: "/espace/admin/taxonomies",
  workspaceAdminRoles: "/espace/admin/roles",
  workspaceAdminAudit: "/espace/admin/audit",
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
  workspaceProfessionalLeads: (slug: string) =>
    `/espace/professionnel/${slug}/leads`,
  workspaceProfessionalLeadsPipeline: (slug: string) =>
    `/espace/professionnel/${slug}/leads?view=pipeline`,
  workspaceProfessionalLead: (slug: string, leadId: string) =>
    `/espace/professionnel/${slug}/leads/${leadId}`,
  workspaceCompany: (slug: string) => `/espace/entreprise/${slug}`,
  workspaceCompanyMembers: (slug: string) =>
    `/espace/entreprise/${slug}/members`,
  workspaceCompanyLeads: (slug: string) =>
    `/espace/entreprise/${slug}/leads`,
  workspaceCompanyLeadsPipeline: (slug: string) =>
    `/espace/entreprise/${slug}/leads?view=pipeline`,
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
    adminCompanies: "/espace/admin/entreprises",
    adminLeads: "/espace/admin/leads",
    adminGeography: "/espace/admin/geographie",
    adminTaxonomies: "/espace/admin/taxonomies",
    adminRoles: "/espace/admin/roles",
    adminAudit: "/espace/admin/audit",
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
    isWorkspacePathname(path) ||
    isStudioPathname(path)
  );
}

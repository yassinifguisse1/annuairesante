import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { ProfessionalProfile } from "@/components/professional/professional-profile";
import {
  getLocalizedProfessional,
  getProfessionalBySlug,
  listProfessionalProfiles,
} from "@/config/professionals";
import { isSupportedLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import { PROFESSIONALS } from "@/routing/fixtures";
import { SLUG_REDIRECTS } from "@/routing/redirects";
import { createRoutes } from "@/routing/routes";
import { requireCatalogEntry, requirePublishedLocale } from "@/routing/resolve";
import { buildProfessionalMetadata } from "@/seo/builders";
import { buildProfessionalJsonLd } from "@/seo/professional-json-ld";
import { toNextMetadata } from "@/seo/to-next-metadata";

function listProfessionalRouteSlugs() {
  const published = listProfessionalProfiles().map(
    (professional) => professional.slug,
  );
  const redirected = SLUG_REDIRECTS.filter(
    (redirect) => redirect.entityType === "professional",
  ).map((redirect) => redirect.fromSlug);

  return [...new Set([...published, ...redirected])];
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    listProfessionalRouteSlugs().map((slug) => ({
      locale,
      slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resolvedLocale = requirePublishedLocale(locale);
  requireCatalogEntry(PROFESSIONALS, slug, "professional", (nextSlug) =>
    createRoutes(resolvedLocale).professional(nextSlug),
  );
  const professional = getProfessionalBySlug(slug);

  if (!isSupportedLocale(resolvedLocale) || !professional) {
    notFound();
  }

  const copy = getLocalizedProfessional(professional, resolvedLocale);

  return toNextMetadata(
    buildProfessionalMetadata({
      locale: resolvedLocale,
      name: professional.displayName,
      slug: professional.slug,
      profession: copy.profession,
      city: copy.city,
      ...(professional.specialtySlug
        ? { specialtySlug: professional.specialtySlug }
        : {}),
      ...(copy.seoDescription ? { description: copy.seoDescription } : {}),
      indexability: "indexable",
    }),
  );
}

export default async function ProfessionalPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const resolvedLocale = requirePublishedLocale(locale);

  if (!isValidSlug(slug)) {
    notFound();
  }

  requireCatalogEntry(PROFESSIONALS, slug, "professional", (nextSlug) =>
    createRoutes(resolvedLocale).professional(nextSlug),
  );

  const professional = getProfessionalBySlug(slug);

  if (!isSupportedLocale(resolvedLocale) || !professional) {
    notFound();
  }

  setRequestLocale(resolvedLocale);

  const copy = getLocalizedProfessional(professional, resolvedLocale);
  const document = buildProfessionalMetadata({
    locale: resolvedLocale,
    name: professional.displayName,
    slug: professional.slug,
    profession: copy.profession,
    city: copy.city,
    ...(professional.specialtySlug
      ? { specialtySlug: professional.specialtySlug }
      : {}),
    ...(copy.seoDescription ? { description: copy.seoDescription } : {}),
    indexability: "indexable",
  });
  const jsonLd = buildProfessionalJsonLd({
    professional,
    copy,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <main
      className="mx-auto max-w-[1800px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <ProfessionalProfile
        breadcrumbs={document.breadcrumbs}
        copy={copy}
        locale={resolvedLocale}
        professional={professional}
      />
    </main>
  );
}

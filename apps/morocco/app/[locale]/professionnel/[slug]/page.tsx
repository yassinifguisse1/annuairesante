import { isValidSlug } from "@annuaire-sante/seo/slug";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { PublicProfileSkeleton } from "@/components/loading/public-skeletons";
import { ProfessionalProfile } from "@/components/professional/professional-profile";
import { getPublishedProfessional } from "@/lib/public-directory";
import {
  redirectProfessionalIfNeeded,
  requireAppLocale,
} from "@/routing/resolve";
import { buildProfessionalMetadata } from "@/seo/builders";
import { buildProfessionalJsonLd } from "@/seo/professional-json-ld";
import { hasProfessionalPublicContact } from "@/seo/profile-description";
import { toNextMetadata } from "@/seo/to-next-metadata";

export const dynamic = "force-dynamic";

async function loadPageProfessional(locale: string, slug: string) {
  const resolvedLocale = requireAppLocale(locale);
  if (!isValidSlug(slug)) notFound();
  redirectProfessionalIfNeeded(resolvedLocale, slug);
  const professional = await getPublishedProfessional(slug, resolvedLocale);
  if (professional === null) notFound();
  return { locale: resolvedLocale, professional };
}

async function professionalDocument(result: Awaited<ReturnType<typeof loadPageProfessional>>) {
  const t = await getTranslations({
    locale: result.locale,
    namespace: "profile",
  });
  const profession =
    result.professional.professions.find((item) => item.isPrimary)?.name ??
    result.professional.professions.find((item) => item.name !== null)?.name ??
    t("fallbackProfession");
  const city =
    result.professional.locations.find((item) => item.isPrimary)?.city.name ??
    result.professional.locations.find((item) => item.city.name !== null)?.city
      .name ??
    result.professional.serviceAreas.find((item) => item.city?.name)?.city
      ?.name ??
    t("fallbackLocation");
  const specialtySlug = result.professional.specialties.find(
    (item) => item.isPrimary,
  )?.slug;
  return {
    ...result,
    document: buildProfessionalMetadata({
      locale: result.locale,
      name: result.professional.displayName,
      slug: result.professional.slug,
      profession,
      city,
      hasServices: result.professional.services.length > 0,
      hasServiceAreas: result.professional.serviceAreas.length > 0,
      hasPublicContact: hasProfessionalPublicContact(result.professional),
      ...(specialtySlug ? { specialtySlug } : {}),
      ...(result.professional.bio
        ? { description: result.professional.bio }
        : {}),
      indexability: "indexable",
    }),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  return toNextMetadata((await professionalDocument(await loadPageProfessional(locale, slug))).document);
}

export default async function ProfessionalPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const listing = await loadPageProfessional(locale, slug);
  setRequestLocale(listing.locale);
  return (
    <Suspense fallback={<PublicProfileSkeleton />}>
      <ProfessionalContent listing={listing} />
    </Suspense>
  );
}

async function ProfessionalContent({ listing }: { listing: Awaited<ReturnType<typeof loadPageProfessional>> }) {
  const { professional, document } = await professionalDocument(listing);
  const jsonLd = buildProfessionalJsonLd({
    professional,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <main
      className="mx-auto max-w-[1800px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <ProfessionalProfile
        breadcrumbs={document.breadcrumbs}
        professional={professional}
      />
    </main>
  );
}

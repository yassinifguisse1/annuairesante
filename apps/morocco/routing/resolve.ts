import type {
  IndexabilityStatus,
  PublicEntityType,
} from "@annuaire-sante/seo/contracts";
import { isPubliclyResolvable } from "@annuaire-sante/seo/indexability";
import type { Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import {
  findCatalogEntry,
  findCombinationOverride,
  type CatalogEntry,
  type CombinationKey,
} from "@/routing/fixtures";
import { isPublishedLocale } from "@/routing/locales";
import { findSlugRedirect } from "@/routing/redirects";
import { createRoutes } from "@/routing/routes";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";

export function requirePublishedLocale(locale: string): string {
  if (!isPublishedLocale(locale)) {
    notFound();
  }

  return locale;
}

export function requireAppLocale(locale: string): AppLocale {
  requirePublishedLocale(locale);

  if (!isSupportedLocale(locale)) {
    notFound();
  }

  return locale;
}

export function requireCatalogEntry(
  catalog: readonly CatalogEntry[],
  slug: string,
  entityType: PublicEntityType,
  redirectTo?: (nextSlug: string) => string,
): CatalogEntry {
  const redirect = findSlugRedirect(entityType, slug);

  if (redirect) {
    permanentRedirect(
      (redirectTo?.(redirect.toSlug) ?? `/${redirect.toSlug}`) as Route,
    );
  }

  const entry = findCatalogEntry(catalog, slug);

  if (!entry || !isPubliclyResolvable(entry.indexability)) {
    notFound();
  }

  return entry;
}

export function requireCombination(options: {
  kind: CombinationKey;
  primary: CatalogEntry;
  city: CatalogEntry;
}): IndexabilityStatus {
  const override = findCombinationOverride(
    options.kind,
    options.primary.slug,
    options.city.slug,
  );

  return override?.indexability ?? "noindex";
}

export function redirectProfessionalIfNeeded(
  locale: string,
  slug: string,
): void {
  const redirect = findSlugRedirect("professional", slug);

  if (redirect) {
    permanentRedirect(
      createRoutes(locale).professional(redirect.toSlug) as Route,
    );
  }
}

export function redirectCompanyIfNeeded(locale: string, slug: string): void {
  const redirect = findSlugRedirect("company", slug);

  if (redirect) {
    permanentRedirect(createRoutes(locale).company(redirect.toSlug) as Route);
  }
}

export function redirectGuideIfNeeded(locale: string, slug: string): void {
  const redirect = findSlugRedirect("guide", slug);

  if (redirect) {
    permanentRedirect(createRoutes(locale).guide(redirect.toSlug) as Route);
  }
}

export function redirectAuthorIfNeeded(locale: string, slug: string): void {
  const redirect = findSlugRedirect("author", slug);

  if (redirect) {
    permanentRedirect(createRoutes(locale).author(redirect.toSlug) as Route);
  }
}

export function redirectHomeCareServiceIfNeeded(
  locale: string,
  slug: string,
): void {
  const redirect = findSlugRedirect("home-care-service", slug);

  if (redirect) {
    permanentRedirect(
      createRoutes(locale).homeCareService(redirect.toSlug) as Route,
    );
  }
}

export function redirectCityIfNeeded(locale: string, slug: string): void {
  const redirect = findSlugRedirect("city", slug);

  if (redirect) {
    permanentRedirect(createRoutes(locale).city(redirect.toSlug) as Route);
  }
}

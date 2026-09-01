import type { Metadata } from "next";

import { RouteShell } from "@/components/routing/route-shell";
import { requirePublishedLocale } from "@/routing/resolve";
import { buildSearchMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = requirePublishedLocale((await params).locale);
  return toNextMetadata(buildSearchMetadata(locale));
}

export default async function SearchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const document = buildSearchMetadata(
    requirePublishedLocale((await params).locale),
  );

  return (
    <RouteShell
      breadcrumbs={document.breadcrumbs}
      description={document.description}
      title={document.title}
    />
  );
}

import type { Route } from "next";
import { redirect } from "next/navigation";

import { requireAppLocale } from "@/routing/resolve";
import { pathnames } from "@/routing/pathnames";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function ProfessionalLeadPipelineRoute({ params }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  redirect(
    `/${locale}${pathnames.workspaceProfessionalLeadsPipeline(slug)}` as Route,
  );
}

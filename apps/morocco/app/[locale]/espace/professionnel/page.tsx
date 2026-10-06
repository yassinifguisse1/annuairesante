import { redirect } from "next/navigation";
import type { Route } from "next";
import { setRequestLocale } from "next-intl/server";

import { requireAppLocale } from "@/routing/resolve";
import { pathnames } from "@/routing/pathnames";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function ProfessionalWorkspaceIndexPage({ params }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  redirect(`/${locale}${pathnames.workspaceHome}` as Route);
}

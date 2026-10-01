import { setRequestLocale } from "next-intl/server";

import { CompanyMembersPage } from "@/components/workspace/company-members-page";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function CompanyMembersRoute({ params }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);

  return <CompanyMembersPage slug={slug} />;
}

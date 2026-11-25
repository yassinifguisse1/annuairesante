import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CompanyInvitationAcceptance } from "@/components/workspace/company-invitation-acceptance";
import { requireAppLocale } from "@/routing/resolve";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function InvitationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(requireAppLocale(locale));
  return <CompanyInvitationAcceptance />;
}

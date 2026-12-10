"use client";

import { useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { ProviderEditorLoading } from "@/components/loading/account-skeletons";
import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { CompanyProfileEditor } from "@/components/workspace/company-profile-editor";
import { ProfessionalProfileEditor } from "@/components/workspace/professional-profile-editor";
import { api } from "@/convex/_generated/api";
import type { ProviderEditorSection } from "@/domain/account-navigation";
import { adminEditorSections, adminListingHref } from "@/domain/admin-listing";
import { defaultLocale, isSupportedLocale } from "@/i18n/locales";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";

function EditorNotice({ children }: Readonly<{ children: string }>) {
  return <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{children}</p>;
}

function usePrivateQueryEnabled() {
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  return shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
}

/**
 * Reuses the Provider Workspace editors on an administrator's listing page.
 * Every mutation authorizes the caller server-side through `professionals.manage`
 * or `companies.manage`; none of them can change Verification Status.
 */
export function AdminProfessionalEditor({ slug, section }: Readonly<{
  slug: string;
  section: ProviderEditorSection<"professional">;
}>) {
  const t = useTranslations("adminListingManagement.editor");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : defaultLocale;
  const enabled = usePrivateQueryEnabled();
  const workspace = useQuery(api.professionals.selfService.getProfessionalWorkspaceBySlug, enabled ? { slug } : "skip");

  if (workspace === undefined) return <ProviderEditorLoading provider="professional" section={section} />;
  if (workspace === null) return <EditorNotice>{t("unavailable")}</EditorNotice>;
  if (workspace.managed.profileStatus === "archived") return <EditorNotice>{t("archived")}</EditorNotice>;
  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-sm leading-6 text-[#50676b]">{t("verificationNote")}</p>
      <ProfessionalProfileEditor
        getSectionHref={(entry) => adminListingHref("professional", slug, entry)}
        locale={locale}
        section={section}
        sections={adminEditorSections("professional")}
        workspace={workspace}
      />
    </div>
  );
}

export function AdminCompanyEditor({ slug, section, query }: Readonly<{
  slug: string;
  section: ProviderEditorSection<"company">;
  query?: Record<string, string>;
}>) {
  const t = useTranslations("adminListingManagement.editor");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : defaultLocale;
  const enabled = usePrivateQueryEnabled();
  const workspace = useQuery(api.companies.selfService.getCompanyWorkspaceBySlug, enabled ? { slug } : "skip");

  if (workspace === undefined) return <ProviderEditorLoading provider="company" section={section} />;
  if (workspace === null) return <EditorNotice>{t("unavailable")}</EditorNotice>;
  if (workspace.managed.profileStatus === "archived") return <EditorNotice>{t("archived")}</EditorNotice>;
  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-sm leading-6 text-[#50676b]">{t("verificationNote")}</p>
      <CompanyProfileEditor
        getSectionHref={(entry) => adminListingHref("company", slug, entry, query)}
        locale={locale}
        section={section}
        sections={adminEditorSections("company")}
        workspace={workspace}
      />
    </div>
  );
}

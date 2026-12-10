import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { AccountSuspendedNotice } from "@/components/auth/account-suspended-notice";
import { AdminSidebar } from "@/components/workspace/admin-sidebar";
import { cardClassName, secondaryButtonClassName, workspaceSidebarLayoutClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { buildAdminNavigation } from "@/domain/admin-navigation";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

const accessDenialCodes = new Set([
  "FORBIDDEN",
  "UNAUTHENTICATED",
  "AUTH_USER_NOT_FOUND",
  "COUNTRY_USER_NOT_FOUND",
  "COUNTRY_USER_INACTIVE",
]);

export default async function AdminLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch(
    (error: unknown) => {
      const code = getConvexErrorCode(error) ?? "";
      if (code === "ACCOUNT_SUSPENDED") return "suspended" as const;
      return accessDenialCodes.has(code) ? null : undefined;
    },
  );

  if (access === "suspended") return <AccountSuspendedNotice />;

  if (!access) {
    const t = await getTranslations({ locale, namespace: "workspace.admin" });
    return (
      <section className={`${cardClassName} mx-auto max-w-2xl`}>
        <h1 className="text-balance text-2xl font-semibold text-[#171d1f]">
          {t(access === null ? "deniedTitle" : "dashboard.unavailableTitle")}
        </h1>
        <p className="mt-3 text-pretty text-sm leading-6 text-[#456267]">
          {t(access === null ? "deniedDescription" : "dashboard.unavailableDescription")}
        </p>
        <Link className={`${secondaryButtonClassName} mt-6`} href={pathnames.workspaceHome}>
          {t("returnToAccount")}
        </Link>
      </section>
    );
  }

  return (
    <div className={workspaceSidebarLayoutClassName} data-workspace-sidebar>
      <div className="min-w-0">
        <AdminSidebar
          accessLevel={access.accessLevel}
          displayName={access.displayName}
          items={buildAdminNavigation(access.permissionKeys, access.accessLevel)}
        />
      </div>
      <div className="@container/admin w-full min-w-0">{children}</div>
    </div>
  );
}

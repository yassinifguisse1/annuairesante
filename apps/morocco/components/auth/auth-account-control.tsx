"use client";

import { useTranslations } from "next-intl";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { Link } from "@/i18n/navigation";
import { useHydrated } from "@/lib/use-hydrated";
import { pathnames } from "@/routing/pathnames";

const controlClassName =
  "inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border border-[#142d321c] px-3.5 text-center text-[0.81rem] font-bold text-[#29464b] no-underline transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]";

function ConfiguredAuthAccountControl() {
  const t = useTranslations("auth");
  const nav = useTranslations("navigation");
  const hydrated = useHydrated();
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  if (!hydrated || isLoading || !isAuthenticated) {
    return (
      <Link
        aria-busy={!hydrated || isLoading || undefined}
        className={controlClassName}
        href="/connexion"
      >
        {t("signIn")}
      </Link>
    );
  }

  return (
    <Link className={controlClassName} href={pathnames.workspaceHome}>
      {nav("myWorkspace")}
    </Link>
  );
}

export function AuthAccountControl() {
  const isConfigured = useIsConvexConfigured();
  const t = useTranslations("auth");

  if (!isConfigured) {
    return (
      <Link className={controlClassName} href="/connexion">
        {t("signIn")}
      </Link>
    );
  }

  return <ConfiguredAuthAccountControl />;
}

"use client";

import { useQuery } from "convex/react";
import { ArrowUpRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { useHydrated } from "@/lib/use-hydrated";
import { buildAddActivityHref } from "@/lib/safe-return-to";

type AddActivityLinkProps = {
  className?: string | undefined;
  fullWidth?: boolean;
};

/** Hidden for administrative accounts, which cannot manage a listing. */
export function AddActivityLink(props: AddActivityLinkProps) {
  return useIsConvexConfigured()
    ? <ConfiguredAddActivityLink {...props} />
    : <ActivityLink {...props} isAuthenticated={false} />;
}

function ConfiguredAddActivityLink(props: AddActivityLinkProps) {
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const hydrated = useHydrated();
  const canQuery = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const currentUser = useQuery(api.users.queries.getCurrentUser, canQuery ? {} : "skip");
  // A suspended account is refused by every private query, so it is not asked.
  const accountContext = useQuery(
    api.workspace.queries.getMyAccountContext,
    canQuery && currentUser?.status === "active" ? {} : "skip",
  );
  if (hydrated && (accountContext?.hasAdminAccess || currentUser?.status === "suspended")) return null;
  return <ActivityLink {...props} isAuthenticated={hydrated && isAuthenticated} />;
}

function ActivityLink({
  className,
  fullWidth = false,
  isAuthenticated,
}: AddActivityLinkProps & { isAuthenticated: boolean }) {
  const t = useTranslations("navigation");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";

  return (
    <Link
      className={cn(
        "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-[#087f78] px-4.5 text-center text-[0.81rem] font-bold text-white no-underline shadow-[0_8px_20px_rgba(8,127,120,0.18)] transition hover:-translate-y-px hover:bg-[#09645f] hover:shadow-[0_12px_24px_rgba(8,127,120,0.24)] focus-visible:outline-3 focus-visible:outline-[#087f7875] active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none",
        fullWidth && "w-full",
        className,
      )}
      href={buildAddActivityHref({
        locale,
        isAuthenticated,
      })}
    >
      {t("addActivity")}
      <ArrowUpRight
        aria-hidden="true"
        className="rtl:-scale-x-100"
        size={17}
        strokeWidth={2}
      />
    </Link>
  );
}

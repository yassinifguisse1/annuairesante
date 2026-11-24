"use client";

import { useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import {
  buildSignInHref,
  getAutomaticReturnTo,
} from "@/lib/safe-return-to";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";

export function RequireAuth({ children }: { children: ReactNode }) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const pathname = usePathname();
  const isConfigured = useIsConvexConfigured();
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const shouldLoadPrivateData = shouldSubscribeToPrivateQuery({
    isAuthenticated,
    isAuthLoading: isLoading,
    isSigningOut,
  });
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    shouldLoadPrivateData ? {} : "skip",
  );
  const router = useRouter();

  useEffect(() => {
    if (!isConfigured || isLoading) return;
    if (!isAuthenticated) {
      const returnTo = getAutomaticReturnTo(
        `/${locale}${pathname}`,
        new URLSearchParams(window.location.search),
      );
      router.replace(
        buildSignInHref({
          locale,
          ...(returnTo ? { returnTo } : {}),
        }),
      );
    }
  }, [isAuthenticated, isConfigured, isLoading, locale, pathname, router]);

  if (!isConfigured) {
    return (
      <p className="rounded-2xl border border-[#d69e2e55] bg-[#fffaf0] px-4 py-4 text-sm leading-6 text-[#744210]">
        {t("notConfigured")}
      </p>
    );
  }

  if (
    isLoading ||
    isSigningOut ||
    !isAuthenticated ||
    currentUser === undefined
  ) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-[14rem] flex-col items-center justify-center gap-3 text-center"
      >
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin text-[#087f78]"
          size={28}
          strokeWidth={1.8}
        />
        <p className="text-sm font-[650] text-[#567176]">{t("loading")}</p>
      </div>
    );
  }

  if (currentUser === null) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-[14rem] flex-col items-center justify-center gap-3 text-center"
      >
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin text-[#087f78]"
          size={28}
          strokeWidth={1.8}
        />
        <p className="text-sm font-[650] text-[#567176]">{t("provisioning")}</p>
      </div>
    );
  }

  return <>{children}</>;
}

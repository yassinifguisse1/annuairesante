"use client";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useTranslations } from "next-intl";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthPanel } from "@/components/auth/auth-panel";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";

export function AuthExperience() {
  const t = useTranslations("auth");
  const isConfigured = useIsConvexConfigured();
  const { isAuthenticated } = useResolvedConvexAuth();
  const isAccount = isConfigured && isAuthenticated;

  return (
    <AuthPageShell
      copy={
        isAccount
          ? {
              backHome: t("backHome"),
              trust: t("trust"),
              eyebrow: t("accountEyebrow"),
              title: t("accountTitle"),
              description: t("accountDescription"),
            }
          : {
              backHome: t("backHome"),
              trust: t("trust"),
              eyebrow: t("eyebrow"),
              title: t("title"),
              description: t("description"),
            }
      }
      variant={isAccount ? "account" : "signIn"}
    >
      <AuthPanel />
    </AuthPageShell>
  );
}

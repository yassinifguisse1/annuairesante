"use client";

import { useTranslations } from "next-intl";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthPanel } from "@/components/auth/auth-panel";
import { AuthFormSkeleton } from "@/components/loading/auth-skeleton";

export function AuthExperience({ loading = false }: { loading?: boolean }) {
  const t = useTranslations("auth");

  return (
    <AuthPageShell
      copy={
        {
              backHome: t("backHome"),
              trust: t("trust"),
              eyebrow: t("eyebrow"),
              title: t("title"),
              description: t("description"),
            }
      }
      variant="signIn"
    >
      {loading ? <AuthFormSkeleton /> : <AuthPanel />}
    </AuthPageShell>
  );
}

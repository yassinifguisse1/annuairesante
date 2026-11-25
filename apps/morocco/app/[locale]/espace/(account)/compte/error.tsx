"use client";

import { useTranslations } from "next-intl";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";

export default function SettingsError({ retry }: { retry: () => void }) {
  const t = useTranslations("account");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("loadError")}</CardTitle>
        <CardDescription>{t("loadErrorHelp")}</CardDescription>
      </CardHeader>
      <CardContent>
        <button
          className={secondaryButtonClassName}
          onClick={retry}
          type="button"
        >
          {t("retry")}
        </button>
      </CardContent>
    </Card>
  );
}

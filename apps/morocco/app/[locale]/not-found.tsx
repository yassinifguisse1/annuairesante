import { getLocale, getTranslations } from "next-intl/server";

import { RouteShell } from "@/components/routing/route-shell";
import { createRoutes } from "@/routing/routes";

export default async function LocaleNotFound() {
  const locale = await getLocale();
  const t = await getTranslations("errors");
  const seo = await getTranslations("seo");

  return (
    <RouteShell
      breadcrumbs={[
        { name: seo("homeCrumb"), path: createRoutes(locale).home() },
      ]}
      description={t("notFound.description")}
      title={t("notFound.title")}
    />
  );
}

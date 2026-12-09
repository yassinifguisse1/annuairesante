import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminActivityTable } from "@/components/workspace/admin-activity-table";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type ActivityPageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: ActivityPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "workspace.admin.activity" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const [activity, t] = await Promise.all([
    fetchQuery(api.adminOverview.queries.getRecentActivity, {}, { token }).catch((error: unknown) => {
      if (getConvexErrorCode(error) === "FORBIDDEN") redirect(`/${locale}${pathnames.workspace.admin}` as Route);
      return null;
    }),
    getTranslations({ locale, namespace: "workspace.admin" }),
  ]);

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4vw,2.9rem)] leading-tight font-semibold tracking-[-0.04em] text-[#172e32] text-balance">
          {t("activity.title")}
        </h1>
        {activity && <p className="mt-1.5 text-pretty text-sm leading-6 text-[#456267] sm:text-base">{t("activity.description", { limit: activity.limit })}</p>}
      </header>
      {activity ? <AdminActivityTable events={activity.events} kinds={activity.kinds} /> : (
        <section className="rounded-2xl border border-[#dce6e3] bg-white p-5">
          <h2 className="font-semibold">{t("dashboard.unavailableTitle")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#456267]">{t("dashboard.unavailableDescription")}</p>
        </section>
      )}
    </div>
  );
}

import { getTranslations } from "next-intl/server";

export default async function AdminProfessionalDetailLoading() {
  const t = await getTranslations("adminProviders");
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="mx-auto w-full max-w-[86rem] animate-pulse rounded-[1.35rem] border border-[#142d3214] bg-white p-6 text-sm text-[#567176] motion-reduce:animate-none"
    >
      {t("loading")}
    </div>
  );
}

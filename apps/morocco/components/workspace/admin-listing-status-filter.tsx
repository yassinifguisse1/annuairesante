"use client";

import { useTranslations } from "next-intl";
import { useId, useTransition } from "react";

import { fieldClassName } from "@/components/workspace/workspace-styles";
import {
  adminListingStatusFilters,
  resolveAdminListingStatusFilter,
  type AdminListingStatusFilter as StatusFilter,
} from "@/domain/admin-listing";
import { useRouter } from "@/i18n/navigation";
import type { pathnames } from "@/routing/pathnames";

/** Filters an administrator's listings table by publication status through the `status` URL parameter. */
export function AdminListingStatusFilter({ pathname, value }: Readonly<{
  pathname: typeof pathnames.workspaceAdminProfessionals | typeof pathnames.workspaceAdminCompanies;
  value: StatusFilter;
}>) {
  const t = useTranslations("adminListingManagement.statusFilter");
  const status = useTranslations("provider.status");
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();

  return (
    <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={id}>
      {t("label")}
      <select
        aria-busy={pending}
        className={`${fieldClassName} w-auto min-w-48`}
        id={id}
        onChange={(event) => {
          const next = resolveAdminListingStatusFilter(event.currentTarget.value);
          startTransition(() => {
            router.replace(
              { pathname, query: { view: "published", ...(next === "all" ? {} : { status: next }) } },
              { scroll: false },
            );
          });
        }}
        value={value}
      >
        {adminListingStatusFilters.map((entry) => (
          <option key={entry} value={entry}>{entry === "all" ? t("all") : status(entry)}</option>
        ))}
      </select>
    </label>
  );
}

"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  COMPANY_SETTINGS_ITEMS,
  companySettingsHref,
  type CompanySettingsSectionId,
} from "@/domain/company-settings-navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function CompanySettingsLayout({
  activeSection,
  children,
  slug,
}: {
  activeSection: CompanySettingsSectionId;
  children: ReactNode;
  slug: string;
}) {
  const t = useTranslations("provider");
  const router = useRouter();

  return (
    <div className="grid gap-4">
      <header className="border-b border-[#142d3214] pb-4">
        <p className="text-[0.68rem] font-[740] tracking-[0.12em] text-[#597276] uppercase">
          {t("navConfiguration")}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="text-lg font-[740] text-[#1b3034]">
            {t("companySettings")}
          </h2>
          <span aria-hidden="true" className="text-[#9aabaa]">/</span>
          <p className="text-sm font-[650] text-[#587074]">
            {t(`companySettingsNav.${activeSection}`)}
          </p>
        </div>
        <p className="mt-1 max-w-[44rem] text-sm leading-6 text-[#647b7f]">
          {t("companySettingsDescription")}
        </p>
      </header>

      <div className="sticky top-14 z-30 -mx-1 bg-[#f7f8f6]/95 px-1 pt-1 backdrop-blur-md min-[1024px]:top-[3.75rem]">
        <nav
          aria-label={t("companySettingsNavLabel")}
          className="grid gap-1.5 border-b border-[#142d3214] bg-[#f7f8f6] pb-3 min-[1180px]:hidden"
        >
          <label
            className="text-[0.68rem] font-[720] tracking-[0.08em] text-[#597276] uppercase"
            htmlFor="company-settings-section"
          >
            {t("companySettingsSelectLabel")}
          </label>
          <Select
            onValueChange={(value) => {
              router.push(
                companySettingsHref(
                  slug,
                  value as CompanySettingsSectionId,
                ),
              );
            }}
            value={activeSection}
          >
            <SelectTrigger
              aria-label={t("companySettingsSelectLabel")}
              className="group/select min-h-11 rounded-lg border border-[#142d3224] bg-white px-3 text-start shadow-[0_1px_2px_rgba(20,45,50,0.04)] transition-[border-color,box-shadow] duration-150 focus-visible:border-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#087f7840]"
              id="company-settings-section"
            >
              <SelectValue>
                {t(`companySettingsNav.${activeSection}`)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-lg p-1 shadow-[0_12px_30px_rgba(20,45,50,0.16)]">
              {COMPANY_SETTINGS_ITEMS.map((item) => (
                <SelectItem
                  className="rounded-md"
                  key={item.id}
                  value={item.id}
                >
                  {t(`companySettingsNav.${item.labelKey}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </nav>

        <nav
          aria-label={t("companySettingsNavLabel")}
          className="hidden items-end gap-0.5 border-b border-[#142d3214] min-[1180px]:flex"
        >
          {COMPANY_SETTINGS_ITEMS.map((item) => {
            const active = item.id === activeSection;

            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 touch-manipulation items-center whitespace-nowrap rounded-t-lg px-3 py-2 text-[0.8rem] font-[650] no-underline transition-colors duration-150 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-[#087f7875] min-[640px]:px-4",
                  active
                    ? "bg-[#e8f4f0] text-[#09645f] after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#087f78] min-[640px]:after:inset-x-4"
                    : "text-[#50696d] hover:bg-[#f1f5f3] hover:text-[#173d3d]",
                )}
                href={companySettingsHref(slug, item.id)}
                key={item.id}
              >
                <span>{t(`companySettingsNav.${item.labelKey}`)}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="min-w-0">{children}</div>
    </div>
  );
}

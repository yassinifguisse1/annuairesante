"use client";

import { Building2, MapPin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { withSearchParams } from "@/routing/routes";

export type CompanyDirectorySelectOption = {
  slug: string;
  name: string;
};

export type CompaniesSearchHeaderProps = {
  activities: readonly CompanyDirectorySelectOption[];
  cities: readonly CompanyDirectorySelectOption[];
  currentActivity?: string;
  currentCity?: string;
};

export function CompaniesSearchHeader({
  activities,
  cities,
  currentActivity,
  currentCity,
}: CompaniesSearchHeaderProps) {
  const t = useTranslations("companyDirectory.search");
  const router = useRouter();
  const [activity, setActivity] = useState(currentActivity ?? "all");
  const [city, setCity] = useState(currentCity ?? "all");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();

    if (activity !== "all") params.set("activity", activity);
    if (city !== "all") params.set("city", city);

    router.push(withSearchParams(pathnames.companiesHub, params));
  }

  return (
    <form
      className="mt-7 grid gap-2 rounded-[1.3rem] border border-white/90 bg-white/95 p-2.5 shadow-[0_18px_42px_rgba(49,62,62,0.12)] backdrop-blur-md min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)_auto] min-[720px]:items-stretch"
      onSubmit={handleSubmit}
      aria-label={t("title")}
    >
      <div className="flex min-h-[4.4rem] min-w-0 items-center gap-3 rounded-2xl bg-[#f0f8f6] px-4 py-2.5 focus-within:outline-3 focus-within:outline-[#087f7866]">
        <Building2
          className="shrink-0 text-[#087f78]"
          aria-hidden="true"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <label
            className="mb-0.5 block text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase"
            id="company-directory-activity-label"
          >
            {t("activityLabel")}
          </label>
          <Select value={activity} onValueChange={setActivity}>
            <SelectTrigger
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
              aria-labelledby="company-directory-activity-label"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={9}>
              <SelectItem value="all">{t("allActivities")}</SelectItem>
              {activities.map((item) => (
                <SelectItem key={item.slug} value={item.slug}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex min-h-[4.4rem] min-w-0 items-center gap-3 rounded-2xl bg-[#f0f8f6] px-4 py-2.5 focus-within:outline-3 focus-within:outline-[#087f7866]">
        <MapPin
          className="shrink-0 text-[#087f78]"
          aria-hidden="true"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <label
            className="mb-0.5 block text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase"
            id="company-directory-city-label"
          >
            {t("cityLabel")}
          </label>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
              aria-labelledby="company-directory-city-label"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={9}>
              <SelectItem value="all">{t("allCities")}</SelectItem>
              {cities.map((item) => (
                <SelectItem key={item.slug} value={item.slug}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <button
        className="inline-flex min-h-[4.4rem] touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.2)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none"
        type="submit"
      >
        <Search aria-hidden="true" size={19} strokeWidth={2} />
        {t("submit")}
      </button>
    </form>
  );
}

"use client";

import { HeartHandshake, MapPin, Search } from "lucide-react";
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

export type HomeCareSelectOption = {
  slug: string;
  name: string;
};

export type HomeCareSearchHeaderProps = {
  services: readonly HomeCareSelectOption[];
  cities: readonly HomeCareSelectOption[];
  currentService?: string;
  currentCity?: string;
};

export function HomeCareSearchHeader({
  services,
  cities,
  currentService,
  currentCity,
}: HomeCareSearchHeaderProps) {
  const t = useTranslations("homeCareDirectory.search");
  const router = useRouter();
  const [service, setService] = useState(currentService ?? "");
  const [city, setCity] = useState(currentCity ?? "all");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!service) {
      return;
    }

    const href =
      city === "all"
        ? pathnames.homeCareService(service)
        : pathnames.homeCareServiceCity(service, city);
    router.push(href);
  }

  return (
    <form
      aria-label={t("title")}
      className="mt-7 grid gap-2 rounded-[1.3rem] border border-white/90 bg-white/95 p-2.5 shadow-[0_18px_42px_rgba(49,62,62,0.12)] backdrop-blur-md min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto] min-[720px]:items-stretch"
      onSubmit={handleSubmit}
    >
      <div className="flex min-h-[4.4rem] min-w-0 items-center gap-3 rounded-2xl bg-[#f0f8f6] px-4 py-2.5 focus-within:outline-3 focus-within:outline-[#087f7866]">
        <HeartHandshake
          aria-hidden="true"
          className="shrink-0 text-[#087f78]"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <label
            className="mb-0.5 block text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase"
            id="home-care-service-label"
          >
            {t("serviceLabel")}
          </label>
          <Select required value={service} onValueChange={setService}>
            <SelectTrigger
              aria-labelledby="home-care-service-label"
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
            >
              <SelectValue placeholder={t("servicePlaceholder")} />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={9}>
              {services.map((item) => (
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
          aria-hidden="true"
          className="shrink-0 text-[#087f78]"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <label
            className="mb-0.5 block text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase"
            id="home-care-city-label"
          >
            {t("cityLabel")}
          </label>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger
              aria-labelledby="home-care-city-label"
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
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
        className="inline-flex min-h-[4.4rem] touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.2)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transform-none motion-reduce:transition-none"
        disabled={!service}
        type="submit"
      >
        <Search aria-hidden="true" size={19} strokeWidth={2} />
        {t("submit")}
      </button>
    </form>
  );
}

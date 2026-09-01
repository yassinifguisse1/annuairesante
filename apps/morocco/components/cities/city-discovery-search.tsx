"use client";

import { MapPin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveCityDiscoveryHref } from "@/config/city-discovery";
import { useRouter } from "@/i18n/navigation";

export type CityDiscoveryOption = {
  id: string;
  name: string;
};

export type CityDiscoverySearchProps = {
  citySlug: string;
  cityName: string;
  intents: readonly CityDiscoveryOption[];
};

export function CityDiscoverySearch({
  citySlug,
  cityName,
  intents,
}: CityDiscoverySearchProps) {
  const t = useTranslations("citiesDirectory.search");
  const router = useRouter();
  const [intent, setIntent] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = resolveCityDiscoveryHref(intent, citySlug);
    if (!href) return;
    router.push(href);
  }

  return (
    <form
      aria-label={t("title")}
      className="mt-7 grid gap-2 rounded-[1.3rem] border border-white/90 bg-white/95 p-2.5 shadow-[0_18px_42px_rgba(49,62,62,0.12)] backdrop-blur-md min-[720px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.7fr)_auto] min-[720px]:items-stretch"
      onSubmit={handleSubmit}
    >
      <div className="flex min-h-[4.4rem] min-w-0 items-center gap-3 rounded-2xl bg-[#f0f8f6] px-4 py-2.5 focus-within:outline-3 focus-within:outline-[#087f7866]">
        <Search
          aria-hidden="true"
          className="shrink-0 text-[#087f78]"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <label
            className="mb-0.5 block text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase"
            id="city-discovery-intent-label"
          >
            {t("intentLabel")}
          </label>
          <Select
            required
            onValueChange={setIntent}
            {...(intent ? { value: intent } : {})}
          >
            <SelectTrigger
              aria-labelledby="city-discovery-intent-label"
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
            >
              <SelectValue placeholder={t("intentPlaceholder")} />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={9}>
              {intents.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex min-h-[4.4rem] min-w-0 items-center gap-3 rounded-2xl bg-[#e7f3f1] px-4 py-2.5">
        <MapPin
          aria-hidden="true"
          className="shrink-0 text-[#087f78]"
          size={21}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <p className="mb-0.5 text-[0.65rem] font-bold tracking-[0.08em] text-[#567176] uppercase">
            {t("cityLabel")}
          </p>
          <p className="truncate text-[0.9rem] font-semibold text-[#142d32]">
            {cityName}
          </p>
        </div>
      </div>

      <button
        className="inline-flex min-h-[4.4rem] touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.2)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transform-none motion-reduce:transition-none"
        disabled={!intent}
        type="submit"
      >
        <Search aria-hidden="true" size={19} strokeWidth={2} />
        {t("submit")}
      </button>
    </form>
  );
}

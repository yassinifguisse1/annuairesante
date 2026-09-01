"use client";

import { MapPin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type CitiesHubSearchOption = {
  slug: string;
  name: string;
};

export type CitiesHubSearchProps = {
  cities: readonly CitiesHubSearchOption[];
};

export function CitiesHubSearch({ cities }: CitiesHubSearchProps) {
  const t = useTranslations("citiesDirectory.hub");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return cities;

    return cities.filter(
      (item) =>
        item.name.toLocaleLowerCase().includes(needle) ||
        item.slug.includes(needle),
    );
  }, [cities, query]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = city || (matches.length === 1 ? matches[0]?.slug : "");
    if (!selected) return;
    router.push(pathnames.city(selected));
  }

  return (
    <form
      aria-label={t("searchLabel")}
      className="mt-7 grid gap-2 rounded-[1.3rem] border border-white/90 bg-white/95 p-2.5 shadow-[0_18px_42px_rgba(49,62,62,0.12)] backdrop-blur-md min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_auto] min-[720px]:items-stretch"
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
            htmlFor="cities-hub-query"
          >
            {t("searchLabel")}
          </label>
          <input
            autoComplete="off"
            className="w-full min-w-0 border-0 bg-transparent p-0 text-[0.9rem] font-semibold text-[#142d32] outline-none placeholder:font-medium placeholder:text-[#6b8185]"
            id="cities-hub-query"
            onChange={(event) => {
              setQuery(event.target.value);
              setCity("");
            }}
            placeholder={t("cityPlaceholder")}
            type="text"
            value={query}
          />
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
            id="cities-hub-city-label"
          >
            {t("cityLabel")}
          </label>
          <Select onValueChange={setCity} {...(city ? { value: city } : {})}>
            <SelectTrigger
              aria-labelledby="cities-hub-city-label"
              className="group/select min-h-11 border-0 p-0 text-[0.9rem] shadow-none"
            >
              <SelectValue placeholder={t("cityPlaceholder")} />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={9}>
              {matches.map((item) => (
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
        disabled={!city && matches.length !== 1}
        type="submit"
      >
        <Search aria-hidden="true" size={19} strokeWidth={2} />
        {t("submit")}
      </button>
    </form>
  );
}

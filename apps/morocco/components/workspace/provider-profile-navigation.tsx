"use client";

import {
  BriefcaseMedical,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Handshake,
  Languages,
  MapPin,
  Package,
  Phone,
  Route,
  Stethoscope,
  Tag,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import {
  providerEditorHref,
  providerEditorSections,
  type ProviderActivityType,
  type ProviderEditorSection,
} from "@/domain/account-navigation";
import { formatNumber } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type ProviderSectionHref = (
  section: ProviderEditorSection,
) => ComponentProps<typeof Link>["href"];

export type ProviderSectionCounts = Partial<Record<ProviderEditorSection, number>>;

const SECTION_ICONS: Record<Exclude<ProviderEditorSection, "profile">, LucideIcon> = {
  practical: Clock3,
  profession: Stethoscope,
  categories: Tag,
  services: BriefcaseMedical,
  equipment: Package,
  languages: Languages,
  locations: MapPin,
  branches: MapPin,
  coverage: Route,
  contacts: Phone,
  affiliations: Handshake,
};

function getSectionIcon(
  type: ProviderActivityType,
  item: ProviderEditorSection,
): LucideIcon {
  if (item === "profile") {
    return type === "company" ? Building2 : UserRound;
  }
  return SECTION_ICONS[item];
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const scrollButtonClassName =
  "absolute top-1/2 z-20 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#345459] shadow-[0_0_0_1px_rgba(20,45,50,0.1),0_1px_2px_rgba(20,45,50,0.06)] backdrop-blur-xs transition-[color,background-color,box-shadow,transform] duration-150 ease-out hover:bg-[#edf5f2] hover:text-[#085c57] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.28),0_2px_4px_rgba(8,127,120,0.08)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] motion-reduce:transition-none motion-reduce:active:scale-100";

export function ProviderProfileNavigation({
  type,
  slug,
  section,
  sections,
  getSectionHref,
  counts,
  actions,
}: Readonly<{
  type: ProviderActivityType;
  slug: string;
  section: ProviderEditorSection;
  /** Restricts the editor to a subset of sections, such as the administrator's. */
  sections?: readonly ProviderEditorSection[];
  /** Builds section links for a workspace other than Personal Account Settings. */
  getSectionHref?: ProviderSectionHref;
  /** Optional live item counts shown as quiet tabular pills beside populated sections. */
  counts?: ProviderSectionCounts;
  /** Optional trailing toolbar actions (e.g., Preview profile), aligned on the same baseline. */
  actions?: ReactNode;
}>) {
  const t = useTranslations("provider");
  const locale = useLocale();
  const items = sections ?? providerEditorSections[type];
  const scrollerRef = useRef<HTMLElement | null>(null);
  const hasMountedRef = useRef(false);
  const [scrollState, setScrollState] = useState({
    canScrollStart: false,
    canScrollEnd: false,
  });

  const countsSignature = items
    .map((item) => `${item}:${counts?.[item] ?? ""}`)
    .join("|");

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;

    const maxScroll = element.scrollWidth - element.clientWidth;
    if (maxScroll <= 1) {
      setScrollState((current) =>
        current.canScrollStart || current.canScrollEnd
          ? { canScrollStart: false, canScrollEnd: false }
          : current,
      );
      return;
    }

    const isRtl =
      typeof window !== "undefined" &&
      window.getComputedStyle(element).direction === "rtl";
    const offsetFromStart = isRtl
      ? element.scrollLeft > 0
        ? maxScroll - element.scrollLeft
        : -element.scrollLeft
      : element.scrollLeft;

    const canScrollStart = offsetFromStart > 1;
    const canScrollEnd = offsetFromStart < maxScroll - 1;

    setScrollState((current) =>
      current.canScrollStart === canScrollStart &&
      current.canScrollEnd === canScrollEnd
        ? current
        : { canScrollStart, canScrollEnd },
    );
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;

    const frameId = window.requestAnimationFrame(updateScrollState);
    element.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState, { passive: true });

    const observer =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(updateScrollState)
        : null;
    observer?.observe(element);

    return () => {
      window.cancelAnimationFrame(frameId);
      element.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      observer?.disconnect();
    };
  }, [countsSignature, updateScrollState]);

  useEffect(() => {
    const element = scrollerRef.current;
    const activeTab = element?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeTab || typeof activeTab.scrollIntoView !== "function") {
      hasMountedRef.current = true;
      return;
    }

    const behavior: ScrollBehavior =
      !hasMountedRef.current || prefersReducedMotion() ? "auto" : "smooth";

    hasMountedRef.current = true;
    activeTab.scrollIntoView({
      behavior,
      inline: "nearest",
      block: "nearest",
    });

    const frameId = window.requestAnimationFrame(updateScrollState);
    return () => window.cancelAnimationFrame(frameId);
  }, [section, updateScrollState]);

  function scrollTabs(direction: "previous" | "next") {
    const element = scrollerRef.current;
    if (!element) return;

    const isRtl =
      typeof window !== "undefined" &&
      window.getComputedStyle(element).direction === "rtl";
    const step = Math.max(160, Math.round(element.clientWidth * 0.65));
    const delta =
      direction === "previous"
        ? isRtl
          ? step
          : -step
        : isRtl
          ? -step
          : step;
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";

    if (typeof element.scrollBy === "function") {
      element.scrollBy({ left: delta, behavior });
    } else {
      element.scrollLeft += delta;
    }
  }

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col sm:flex-row sm:items-center sm:border-b sm:border-[#dce6e3]",
        !actions && "border-b border-[#dce6e3]",
      )}
      data-slot="provider-profile-navigation"
    >
      <div
        className={cn(
          "relative flex min-w-0 flex-1 items-center",
          actions && "border-b border-[#dce6e3] sm:border-b-0",
        )}
      >
        {scrollState.canScrollStart ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 start-0 z-10 w-12 bg-gradient-to-r from-[#fcfcfa] via-[#fcfcfa]/90 to-transparent rtl:bg-gradient-to-l"
            />
            <button
              aria-label={t("tabsNav.scrollPrevious")}
              className={cn(scrollButtonClassName, "start-0.5")}
              onClick={() => scrollTabs("previous")}
              type="button"
            >
              <ChevronLeft
                aria-hidden="true"
                className="rtl:-scale-x-100"
                size={15}
                strokeWidth={2}
              />
            </button>
          </>
        ) : null}

        <nav
          aria-label={t("editActivityProfile")}
          className="flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 overflow-x-auto scroll-px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          ref={scrollerRef}
        >
          {items.map((item) => {
            const isActive = item === section;
            const Icon = getSectionIcon(type, item);
            const count = counts?.[item];
            const showCount = typeof count === "number" && count > 0;
            const label = t(
              type === "company" && item === "profile"
                ? "nav.companyProfile"
                : type === "company" && item === "practical"
                  ? "nav.companyPractical"
                  : `nav.${item}`,
            );

            return (
              <Link
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-lg pt-2 pb-2.5 text-sm no-underline transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#087f78] motion-reduce:transition-none motion-reduce:active:scale-100",
                  showCount ? "ps-2.5 pe-2.5" : "ps-2.5 pe-3",
                  isActive
                    ? "bg-[#eaf6f2]/70 font-semibold text-[#085c57] after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#087f78] after:content-['']"
                    : "font-medium text-[#3c5b60] hover:bg-[#edf5f2] hover:text-[#142d32]",
                )}
                href={
                  getSectionHref
                    ? getSectionHref(item)
                    : providerEditorHref(type, slug, item)
                }
                key={item}
                scroll={false}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "shrink-0 transition-colors duration-150 ease-out motion-reduce:transition-none",
                    isActive
                      ? "text-[#087f78]"
                      : "text-[#638084] group-hover:text-[#29464b]",
                  )}
                  size={15}
                  strokeWidth={1.85}
                />
                <span>{label}</span>
                {showCount ? (
                  <>
                    {" "}
                    <span
                      className={cn(
                        "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-px text-[0.7rem] leading-4 font-semibold tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none",
                        isActive
                          ? "bg-[#087f78]/14 text-[#085c57]"
                          : "bg-[#e7f0ed] text-[#456469] group-hover:bg-[#dcebe6] group-hover:text-[#1e4a4f]",
                      )}
                      data-slot="provider-tab-count"
                    >
                      {formatNumber(count, locale)}
                    </span>
                  </>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {scrollState.canScrollEnd ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 end-0 z-10 w-12 bg-gradient-to-l from-[#fcfcfa] via-[#fcfcfa]/90 to-transparent rtl:bg-gradient-to-r"
            />
            <button
              aria-label={t("tabsNav.scrollNext")}
              className={cn(scrollButtonClassName, "end-0.5")}
              onClick={() => scrollTabs("next")}
              type="button"
            >
              <ChevronRight
                aria-hidden="true"
                className="rtl:-scale-x-100"
                size={15}
                strokeWidth={2}
              />
            </button>
          </>
        ) : null}
      </div>

      {actions ? (
        <div
          className="flex shrink-0 items-center justify-end gap-2 pt-2.5 sm:ms-2 sm:pt-0 sm:pb-1"
          data-slot="provider-profile-navigation-actions"
        >
          <span
            aria-hidden="true"
            className="hidden h-5 w-px shrink-0 bg-[#dce6e3] sm:block"
          />
          <div className="flex shrink-0 items-center gap-2 sm:ps-1">{actions}</div>
        </div>
      ) : null}
    </div>
  );
}

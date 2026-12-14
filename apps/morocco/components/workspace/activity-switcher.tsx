"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronsUpDown,
  Plus,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";

import { monogramInitials } from "@/components/public-profile/provider-monogram";
import {
  providerActivityEntryHref,
  providerEditorHref,
  type AccountNavActivityImage,
  type AccountNavActivityItem,
  type ProviderActivityType,
} from "@/domain/account-navigation";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { isLoopbackImageUrl } from "@/lib/convex-image-host";
import { isSameWindowLinkClick } from "@/lib/navigation-disclosure";
import { cn } from "@/lib/utils";

const KNOWN_ROLES = new Set(["owner", "manager", "secretary", "editor", "sales", "staff"]);
const SEARCH_THRESHOLD = 6;

const DARK_AVATAR_TINTS = [
  "bg-[linear-gradient(145deg,#18948a_0%,#0b5c57_100%)]",
  "bg-[linear-gradient(145deg,#4f6bb8_0%,#2f4382_100%)]",
  "bg-[linear-gradient(145deg,#bf5668_0%,#843242_100%)]",
  "bg-[linear-gradient(145deg,#c28926_0%,#85570f_100%)]",
] as const;

const STATUS_DOT_CLASS: Record<ProviderProfileStatus, string> = {
  published: "bg-[#4ee3c1] shadow-[0_0_0_2px_rgba(78,227,193,0.2)]",
  draft: "bg-[#f2b94b]",
  pending_review: "bg-[#6db3ff]",
  suspended: "bg-[#f87171]",
  archived: "bg-[#8fa8a6]",
};

const STATUS_TEXT_CLASS: Record<ProviderProfileStatus, string> = {
  published: "text-[#9cf5df]",
  draft: "text-[#f8da9d]",
  pending_review: "text-[#b9dbff]",
  suspended: "text-[#ffc7c7]",
  archived: "text-[#b6cfcd]",
};

function darkTintFor(seed: string): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return DARK_AVATAR_TINTS[hash % DARK_AVATAR_TINTS.length] ?? DARK_AVATAR_TINTS[0];
}

function ActivityAvatar({
  name,
  seed,
  type,
  image,
  size,
}: {
  name: string;
  seed: string;
  type: ProviderActivityType;
  image?: AccountNavActivityImage | null | undefined;
  size: "sm" | "md";
}) {
  const isCompany = type === "company";
  const dimensions = size === "md" ? "size-9 text-[0.78rem]" : "size-8 text-[0.7rem]";
  const radius = isCompany
    ? size === "md"
      ? "rounded-[10px]"
      : "rounded-[8px]"
    : "rounded-full";

  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden select-none", dimensions, radius)}
    >
      {image ? (
        <Image
          alt=""
          className={cn(
            "bg-white outline outline-1 -outline-offset-1 outline-white/10",
            isCompany ? "object-contain p-[10%]" : "object-cover",
            radius,
          )}
          fill
          sizes={size === "md" ? "36px" : "32px"}
          src={image.url}
          unoptimized={isLoopbackImageUrl(image.url)}
        />
      ) : (
        <span
          className={cn(
            "relative grid size-full place-items-center font-['Figtree_Variable','Avenir_Next',sans-serif] font-semibold tracking-[-0.03em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_0_1px_rgba(255,255,255,0.14)]",
            radius,
            darkTintFor(seed),
          )}
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0))]"
          />
          <span className="relative">{monogramInitials(name)}</span>
        </span>
      )}
    </span>
  );
}

function ActivityStatusIndicator({ status }: { status: ProviderProfileStatus }) {
  const t = useTranslations("provider");
  return (
    <span className={cn("inline-flex items-center gap-1.5", STATUS_TEXT_CLASS[status])}>
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT_CLASS[status])}
      />
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}

function ActivityRow({
  activity,
  active,
  href,
}: {
  activity: AccountNavActivityItem;
  active: boolean;
  href: ReturnType<typeof providerEditorHref> | string;
}) {
  const t = useTranslations("provider");
  const archived = activity.profileStatus === "archived";
  const roleText = activity.customRoleName ?? (KNOWN_ROLES.has(activity.role)
    ? t(`role.${activity.role as "owner" | "manager" | "secretary" | "editor" | "sales" | "staff"}`)
    : null);

  return (
    <li>
      <Link
        aria-current={active ? "true" : undefined}
        className={cn(
          "group/row flex min-h-12 items-center gap-2.5 rounded-[10px] px-2 py-2 text-start no-underline outline-none transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8aead7] motion-reduce:transition-none",
          active
            ? "bg-[#1f4e4c] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(138,234,215,0.26)]"
            : "text-[#dceceb] hover:bg-white/[0.07] hover:text-white",
          archived && !active && "opacity-65 text-[#b5cfcd]",
          archived && active && "opacity-85",
        )}
        data-switcher-item="true"
        href={href}
      >
        <ActivityAvatar
          image={activity.profileImage}
          name={activity.label}
          seed={activity.slug}
          size="sm"
          type={activity.type}
        />
        <span className="min-w-0 flex-1">
          <bdi
            className="block line-clamp-2 text-[0.8125rem] leading-[1.3] font-semibold wrap-anywhere"
            title={activity.label}
          >
            {activity.label}
          </bdi>
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.6875rem] leading-none font-medium">
            {activity.profileStatus ? (
              <ActivityStatusIndicator status={activity.profileStatus} />
            ) : null}
            {roleText ? (
              <>
                {activity.profileStatus ? (
                  <span aria-hidden="true" className="text-white/25">·</span>
                ) : null}
                <bdi className="wrap-anywhere text-[#9cc2bf]">{roleText}</bdi>
              </>
            ) : null}
          </span>
        </span>
        {active ? (
          <Check
            aria-hidden="true"
            className="ms-auto shrink-0 text-[#8aead7]"
            size={15}
            strokeWidth={2.5}
          />
        ) : null}
      </Link>
    </li>
  );
}

export function ActivitySwitcher({
  activities,
  selected,
  addHref,
  isAdding,
  isAccountPage,
  headerAction,
  sidebarCollapsed = false,
}: {
  activities: readonly AccountNavActivityItem[];
  selected: AccountNavActivityItem | undefined;
  addHref: string;
  isAdding: boolean;
  isAccountPage: boolean;
  headerAction?: ReactNode;
  sidebarCollapsed?: boolean;
}) {
  const t = useTranslations("provider");
  const nav = useTranslations("navigation");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [prevHref, setPrevHref] = useState(selected?.href);
  if (selected?.href !== prevHref) {
    setPrevHref(selected?.href);
    if (open) {
      setOpen(false);
      setQuery("");
    }
  }
  if (sidebarCollapsed && open) {
    setOpen(false);
    setQuery("");
  }
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const eyebrowId = useId();

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        close(false);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        close(true);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [close, open]);

  const showSearch = activities.length >= SEARCH_THRESHOLD;
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const filtered = useMemo(() => {
    if (!normalizedQuery) return activities;
    return activities.filter(
      (activity) =>
        activity.label.toLocaleLowerCase().includes(normalizedQuery) ||
        activity.slug.toLocaleLowerCase().includes(normalizedQuery),
    );
  }, [activities, normalizedQuery]);

  const professionals = useMemo(
    () => filtered.filter((activity) => activity.type === "professional"),
    [filtered],
  );
  const companies = useMemo(
    () => filtered.filter((activity) => activity.type === "company"),
    [filtered],
  );
  const hasBothGroups = professionals.length > 0 && companies.length > 0;

  const focusSwitcherItem = useCallback((position: "active-or-first" | "first" | "last") => {
    const items = panelRef.current?.querySelectorAll<HTMLElement>("[data-switcher-item='true']");
    if (!items || items.length === 0) return;
    if (position === "last") {
      items[items.length - 1]?.focus();
      return;
    }
    if (position === "active-or-first") {
      const current = panelRef.current?.querySelector<HTMLElement>("[data-switcher-item='true'][aria-current='true']");
      (current ?? items[0])?.focus();
      return;
    }
    items[0]?.focus();
  }, []);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        requestAnimationFrame(() => {
          if (showSearch) {
            searchInputRef.current?.focus();
          } else {
            focusSwitcherItem(event.key === "ArrowUp" ? "last" : "active-or-first");
          }
        });
      } else {
        focusSwitcherItem(event.key === "ArrowUp" ? "last" : "first");
      }
    }
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>("[data-switcher-item='true']") ?? [],
    );
    if (items.length === 0) return;

    const activeElement = document.activeElement;
    if (activeElement === searchInputRef.current) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[0]?.focus();
      }
      return;
    }

    const index = activeElement instanceof HTMLElement ? items.indexOf(activeElement) : -1;
    if (index === -1) return;

    event.preventDefault();
    if (event.key === "Home") {
      items[0]?.focus();
    } else if (event.key === "End") {
      items[items.length - 1]?.focus();
    } else if (event.key === "ArrowDown") {
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      if (index === 0 && showSearch) {
        searchInputRef.current?.focus();
      } else {
        items[(index - 1 + items.length) % items.length]?.focus();
      }
    }
  }

  function handlePanelClick(event: MouseEvent<HTMLDivElement>) {
    if (open && panelRef.current && isSameWindowLinkClick(event.nativeEvent, panelRef.current)) {
      close(false);
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!open) return;
    const nextFocused = event.relatedTarget;
    if (nextFocused instanceof Node && !containerRef.current?.contains(nextFocused)) {
      close(false);
    }
  }

  if (activities.length === 0) {
    return (
      <div className="border-b border-white/[0.08] pb-3">
        {headerAction ? (
          <div className="mb-1.5 flex items-center justify-between gap-2 ps-1">
            <span className="text-[0.6875rem] font-semibold text-[#8db8b4] ltr:tracking-[0.06em] ltr:uppercase">
              {t("myActivities")}
            </span>
            {headerAction}
          </div>
        ) : null}
        <Link
          aria-current={isAdding ? "page" : undefined}
          className={cn(
            "group/empty flex min-h-[3.5rem] items-center gap-2.5 rounded-[14px] ps-2.5 pe-2.5 py-2 text-start text-sm font-semibold text-white no-underline outline-none transition-[scale,background-color,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7] motion-reduce:transition-none",
            isAdding
              ? "bg-[linear-gradient(180deg,#214d50_0%,#193f42_100%)] shadow-[0_6px_16px_rgba(4,16,18,0.34),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(138,234,215,0.4)]"
              : "bg-[linear-gradient(180deg,rgba(255,255,255,0.085)_0%,rgba(255,255,255,0.035)_100%)] shadow-[0_1px_2px_rgba(4,16,18,0.28),inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.1)] hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.125)_0%,rgba(255,255,255,0.055)_100%)] hover:shadow-[0_4px_12px_rgba(4,16,18,0.34),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(138,234,215,0.28)]",
          )}
          href={addHref}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#8aead7]/14 text-[#8aead7] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(138,234,215,0.25)] transition-colors duration-150 group-hover/empty:bg-[#8aead7]/22">
            <Plus aria-hidden="true" size={17} strokeWidth={2.25} />
          </span>
          <span className="min-w-0 flex-1 truncate">{nav("addActivity")}</span>
          <ArrowRight
            aria-hidden="true"
            className="ms-auto shrink-0 text-[#8aead7]/65 transition-[translate,color] duration-150 ease-out group-hover/empty:translate-x-0.5 group-hover/empty:text-[#8aead7] rtl:rotate-180 rtl:group-hover/empty:-translate-x-0.5 motion-reduce:transition-none"
            size={15}
            strokeWidth={2}
          />
        </Link>
      </div>
    );
  }

  const selectedRole =
    selected?.customRoleName ??
    (selected && KNOWN_ROLES.has(selected.role)
      ? t(`role.${selected.role as "owner" | "manager" | "secretary" | "editor" | "sales" | "staff"}`)
      : null);

  function activityHref(activity: AccountNavActivityItem) {
    return isAccountPage && activity.canManageListing
      ? providerEditorHref(activity.type, activity.slug)
      : providerActivityEntryHref(activity);
  }

  return (
    <div
      className="min-w-0 border-b border-white/[0.08] pb-3"
      onBlur={handleBlur}
      ref={containerRef}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 ps-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className="truncate text-[0.6875rem] font-semibold text-[#8db8b4] ltr:tracking-[0.06em] ltr:uppercase"
            id={eyebrowId}
          >
            {t("myActivities")}
          </span>
          {activities.length > 1 ? (
            <span
              aria-hidden="true"
              className="inline-flex h-[1.125rem] min-w-[1.125rem] shrink-0 items-center justify-center rounded-full bg-white/[0.08] px-1.5 text-[0.65rem] font-semibold text-[#a0eadb] tabular-nums shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
            >
              {activities.length}
            </span>
          ) : null}
        </span>
        {headerAction}
      </div>

      <div className="relative">
        <button
          aria-controls={panelId}
          aria-describedby={eyebrowId}
          aria-expanded={open}
          aria-haspopup="true"
          className={cn(
            "group/trigger relative flex min-h-[3.5rem] w-full cursor-pointer items-center gap-2.5 rounded-[14px] ps-2.5 pe-2 py-2 text-start text-white outline-none touch-manipulation select-none transition-[scale,background-color,box-shadow] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7] motion-reduce:transition-none",
            open
              ? "bg-[linear-gradient(180deg,#214d50_0%,#193f42_100%)] shadow-[0_6px_16px_rgba(4,16,18,0.38),inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(138,234,215,0.42)]"
              : "bg-[linear-gradient(180deg,rgba(255,255,255,0.085)_0%,rgba(255,255,255,0.035)_100%)] shadow-[0_1px_2px_rgba(4,16,18,0.28),inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.09)] hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.125)_0%,rgba(255,255,255,0.055)_100%)] hover:shadow-[0_4px_12px_rgba(4,16,18,0.34),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(138,234,215,0.26)]",
          )}
          data-testid="activity-switcher-trigger"
          onClick={() => setOpen((current) => !current)}
          onKeyDown={handleTriggerKeyDown}
          ref={triggerRef}
          type="button"
        >
          {selected ? (
            <ActivityAvatar
              image={selected.profileImage}
              name={selected.label}
              seed={selected.slug}
              size="md"
              type={selected.type}
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white/[0.08] text-[#8aead7] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(255,255,255,0.1)]"
            >
              <BriefcaseBusiness size={17} strokeWidth={1.75} />
            </span>
          )}

          <span className="min-w-0 flex-1">
            <bdi
              className="block truncate text-[0.875rem] leading-[1.25] font-semibold text-white"
              title={selected?.label}
            >
              {selected?.label ?? t("selectActivity")}
            </bdi>
            {selected && (selected.profileStatus || selectedRole) ? (
              <span className="mt-1 flex items-center gap-1.5 text-[0.7rem] leading-none font-medium">
                {selected.profileStatus ? (
                  <ActivityStatusIndicator status={selected.profileStatus} />
                ) : null}
                {selectedRole ? (
                  <>
                    {selected.profileStatus ? (
                      <span aria-hidden="true" className="text-white/25">·</span>
                    ) : null}
                    <bdi className="truncate text-[#9cc2bf]">{selectedRole}</bdi>
                  </>
                ) : null}
              </span>
            ) : null}
          </span>

          <span
            aria-hidden="true"
            className={cn(
              "ms-auto grid size-6 shrink-0 place-items-center rounded-md transition-[background-color,color] duration-150 ease-out",
              open
                ? "bg-[#8aead7]/16 text-[#a9f5e6]"
                : "text-[#8fd9cc]/85 group-hover/trigger:bg-white/[0.08] group-hover/trigger:text-[#b2f4e6]",
            )}
          >
            <ChevronsUpDown size={14} strokeWidth={2} />
          </span>
        </button>

        <div
          aria-hidden={!open}
          aria-labelledby={eyebrowId}
          className={cn(
            "absolute inset-x-0 top-[calc(100%+0.45rem)] z-30 origin-top rounded-2xl bg-[linear-gradient(180deg,#123539_0%,#0c2528_100%)] p-1.5 shadow-[0_22px_50px_-10px_rgba(3,14,16,0.78),0_6px_16px_-4px_rgba(3,14,16,0.5),0_0_0_1px_rgba(255,255,255,0.12),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-[opacity,translate,scale,visibility] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            open
              ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
              : "pointer-events-none invisible -translate-y-1.5 scale-[0.97] opacity-0",
          )}
          data-state={open ? "open" : "closed"}
          data-testid="activity-switcher-panel"
          id={panelId}
          inert={!open || undefined}
          onClick={handlePanelClick}
          onKeyDown={handlePanelKeyDown}
          ref={panelRef}
          role="region"
        >
          {showSearch ? (
            <div className="relative mb-1.5">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-[#86aca9]"
                size={14}
                strokeWidth={2}
              />
              <input
                aria-label={t("filterActivities")}
                className="h-9 w-full rounded-[10px] bg-white/[0.06] ps-8 pe-7 text-xs font-medium text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] outline-none placeholder:text-[#86aca9] transition-[background-color,box-shadow] duration-150 focus:bg-white/[0.09] focus:shadow-[inset_0_0_0_1px_rgba(138,234,215,0.45)]"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("filterActivities")}
                ref={searchInputRef}
                type="text"
                value={query}
              />
              {query ? (
                <button
                  aria-label={t("clearActivityFilter")}
                  className="absolute end-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[#86aca9] outline-none hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#8aead7]"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                  type="button"
                >
                  <X aria-hidden="true" size={12} strokeWidth={2.25} />
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="max-h-[min(19rem,calc(100dvh-17rem))] overflow-y-auto overscroll-contain [scrollbar-color:rgba(160,234,219,0.25)_transparent] [scrollbar-width:thin]">
            {filtered.length === 0 ? (
              <p className="px-2.5 py-5 text-center text-xs font-medium text-[#8fb5b2]">
                {t("noMatchingActivities")}
              </p>
            ) : (
              <>
                {professionals.length > 0 ? (
                  <div>
                    <div className="flex items-center gap-1.5 px-2 pt-1 pb-1.5 text-[0.65rem] font-semibold text-[#89b3af] ltr:tracking-[0.06em] ltr:uppercase">
                      <Stethoscope
                        aria-hidden="true"
                        className="shrink-0 text-[#8aead7]/75"
                        size={12}
                        strokeWidth={2}
                      />
                      <span className="truncate">{t("professionalProfiles")}</span>
                      {hasBothGroups ? (
                        <span className="ms-auto tabular-nums text-[#729c98]">
                          {professionals.length}
                        </span>
                      ) : null}
                    </div>
                    <ul className="grid gap-0.5">
                      {professionals.map((activity) => (
                        <ActivityRow
                          active={selected?.href === activity.href}
                          activity={activity}
                          href={activityHref(activity)}
                          key={activity.key}
                        />
                      ))}
                    </ul>
                  </div>
                ) : null}

                {companies.length > 0 ? (
                  <div className={cn(professionals.length > 0 && "mt-1.5 border-t border-white/[0.08] pt-1.5")}>
                    <div className="flex items-center gap-1.5 px-2 pt-1 pb-1.5 text-[0.65rem] font-semibold text-[#89b3af] ltr:tracking-[0.06em] ltr:uppercase">
                      <Building2
                        aria-hidden="true"
                        className="shrink-0 text-[#8aead7]/75"
                        size={12}
                        strokeWidth={2}
                      />
                      <span className="truncate">{t("companyProfiles")}</span>
                      {hasBothGroups ? (
                        <span className="ms-auto tabular-nums text-[#729c98]">
                          {companies.length}
                        </span>
                      ) : null}
                    </div>
                    <ul className="grid gap-0.5">
                      {companies.map((activity) => (
                        <ActivityRow
                          active={selected?.href === activity.href}
                          activity={activity}
                          href={activityHref(activity)}
                          key={activity.key}
                        />
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="mt-1.5 border-t border-white/[0.09] pt-1.5">
            <Link
              aria-current={isAdding ? "page" : undefined}
              className={cn(
                "group/add flex min-h-10 items-center gap-2.5 rounded-[10px] ps-2 pe-2.5 py-2 text-[0.8125rem] font-semibold no-underline outline-none transition-[background-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8aead7] motion-reduce:transition-none",
                isAdding
                  ? "bg-[#1f4e4c] text-white shadow-[inset_0_0_0_1px_rgba(138,234,215,0.26)]"
                  : "text-[#cfeae6] hover:bg-white/[0.07] hover:text-white",
              )}
              data-switcher-item="true"
              href={addHref}
            >
              <span className="ms-0.5 grid size-7 shrink-0 place-items-center rounded-[8px] bg-[#8aead7]/12 text-[#8aead7] shadow-[inset_0_0_0_1px_rgba(138,234,215,0.22)] transition-colors duration-150 group-hover/add:bg-[#8aead7]/20 group-hover/add:text-[#b0f7e9]">
                <Plus aria-hidden="true" size={14} strokeWidth={2.4} />
              </span>
              <span className="min-w-0 flex-1 truncate">{nav("addActivity")}</span>
              <ArrowRight
                aria-hidden="true"
                className="ms-auto shrink-0 text-[#8aead7]/55 transition-[translate,color] duration-150 ease-out group-hover/add:translate-x-0.5 group-hover/add:text-[#8aead7] rtl:rotate-180 rtl:group-hover/add:-translate-x-0.5 motion-reduce:transition-none"
                size={14}
                strokeWidth={2}
              />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

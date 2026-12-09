"use client";

/**
 * BoardUI Home Dashboard visual language, adapted to the Annuaire Santé brand.
 *
 * Design decisions (see the Step 11.3 BoardUI Visual Audit): flat soft panels
 * with hairline borders and almost no shadow, compact breadcrumb + strong-but-
 * not-giant titles with right-aligned actions, stat cards with an icon square +
 * big tabular number + delta chip, segmented controls, status-dot chips, small
 * rounded icon-button actions. Teal replaces BoardUI blue; a mint/teal family
 * replaces the lime data accent. No BoardUI source is imported and globals.css
 * is untouched — every pattern is reproduced with existing Tailwind utilities
 * and the project's Figtree/Noto fonts.
 */

import { ChevronRight, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type {
  EditorialLocaleVersion,
  EditorialRole,
  EditorialVisibility,
  EditorialWorkflowStatus,
} from "./editorial-fixtures";

/** Flat, soft, shadowless panel — the core BoardUI surface. */
export const editorialSurface =
  "rounded-[1.15rem] bg-[#f4f6f5] ring-1 ring-inset ring-[#142d3212]";

/** White surface for data tables and asset cards. */
export const editorialCardSurface =
  "rounded-[1.15rem] bg-white ring-1 ring-inset ring-[#142d3212]";

export const editorialPrimaryButton =
  "inline-flex min-h-9 touch-manipulation items-center justify-center gap-1.5 rounded-full bg-[#087f78] px-3.5 text-[0.8rem] font-[720] text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

export const editorialSecondaryButton =
  "inline-flex min-h-9 touch-manipulation items-center justify-center gap-1.5 rounded-full bg-white px-3.5 text-[0.8rem] font-[700] text-[#29464b] ring-1 ring-inset ring-[#142d321f] transition-colors hover:bg-[#f1f6f4] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

export const editorialFieldClassName =
  "min-h-9 w-full rounded-full bg-white px-3.5 text-[0.82rem] font-[560] text-[#142d32] ring-1 ring-inset ring-[#142d321f] outline-none transition-[box-shadow,background-color] placeholder:font-normal placeholder:text-[#526b6f] focus:ring-2 focus:ring-[#087f78]";

export function EditorialBreadcrumb({
  items,
}: {
  items: readonly { label: string; href?: string }[];
}) {
  const t = useTranslations("common");
  return (
    <nav aria-label={t("breadcrumb")} className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-[0.72rem] font-[640] text-[#526b6f]">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li className="flex items-center gap-1" key={`${item.label}-${index}`}>
              {item.href && !last ? (
                <Link
                  className="rounded-md px-1 py-0.5 text-[#526b6f] no-underline hover:text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#087f7875]"
                  href={item.href}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={cn("px-1 py-0.5", last && "font-[720] text-[#1b3034]")}
                >
                  {item.label}
                </span>
              )}
              {last ? null : (
                <ChevronRight
                  aria-hidden="true"
                  className="rtl:rotate-180"
                  size={13}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function EditorialHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex bg flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-pretty font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.4rem,2.4vw,1.75rem)] leading-tight font-[600] tracking-[-0.03em] text-[#171d1f]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[46rem] text-[0.86rem] leading-6 text-[#57706f]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

const deltaTones = {
  positive: "bg-[#e7f6ee] text-[#176849]",
  negative: "bg-[#fdecec] text-[#a23b3b]",
  neutral: "bg-[#eef2f1] text-[#53666a]",
} as const;

export function EditorialDeltaChip({
  tone,
  children,
}: {
  tone: keyof typeof deltaTones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex bg items-center rounded-full px-1.5 py-0.5 text-[0.66rem] font-[760] tabular-nums",
        deltaTones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function EditorialStatCard({
  icon: Icon,
  label,
  value,
  delta,
  caption,
}: {
  icon: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean | "true" | "false" }>;
  label: string;
  value: string;
  delta?: ReactNode;
  caption?: string;
}) {
  return (
    <div className={cn(editorialSurface, "flex flex-col gap-3 p-3.5")}>
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-[0.65rem] bg-[#e8f2ef] text-[#087f78]"
      >
        <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <div>
        <p className="text-[0.72rem] font-[680] text-[#526b6f]">{label}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <span className="text-[1.4rem] leading-none font-[680] tracking-[-0.02em] tabular-nums text-[#1b3034]">
            {value}
          </span>
          {delta}
        </div>
        {caption ? (
          <p className="mt-1.5 text-[0.72rem] text-[#526b6f]">{caption}</p>
        ) : null}
      </div>
    </div>
  );
}

export function EditorialPanel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn(editorialSurface, "overflow-hidden", className)}>
      {title || action ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3.5 pb-2">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-[0.92rem] font-[720] text-[#1b3034]">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-[0.76rem] text-[#526b6f]">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={cn("px-4 pb-4", !title && !action && "pt-4", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}

export function EditorialSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      aria-label={ariaLabel}
      className="inline-flex items-center gap-0.5 rounded-full bg-[#e9efed] p-0.5"
      role="group"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            aria-pressed={active}
            className={cn(
              "touch-manipulation rounded-full font-[700] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875]",
              size === "sm"
                ? "min-h-7 px-2.5 text-[0.72rem]"
                : "min-h-8 px-3 text-[0.76rem]",
              active
                ? "bg-white text-[#09645f] shadow-[0_1px_2px_rgba(20,45,50,0.12)]"
                : "text-[#526b6f] hover:text-[#09645f]",
            )}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

const chipTones = {
  teal: "bg-[#e7f4f0] text-[#09645f]",
  green: "bg-[#e7f6ee] text-[#176849]",
  amber: "bg-[#fdf3e0] text-[#8a5a17]",
  slate: "bg-[#eef2f1] text-[#53666a]",
  red: "bg-[#fdecec] text-[#a23b3b]",
  violet: "bg-[#f0eefb] text-[#5b4c86]",
} as const;

export type ChipTone = keyof typeof chipTones;

const dotColors: Record<ChipTone, string> = {
  teal: "bg-[#0c8b82]",
  green: "bg-[#2f9e6f]",
  amber: "bg-[#d69121]",
  slate: "bg-[#93a2a0]",
  red: "bg-[#c0574f]",
  violet: "bg-[#7c6bc0]",
};

export function EditorialChip({
  tone,
  dot = false,
  children,
  ltr = false,
}: {
  tone: ChipTone;
  dot?: boolean;
  children: ReactNode;
  ltr?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-[0.68rem] font-[720]",
        chipTones[tone],
      )}
      dir={ltr ? "ltr" : undefined}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn("size-1.5 rounded-full", dotColors[tone])}
        />
      ) : null}
      {children}
    </span>
  );
}

export function EditorialIconButton({
  label,
  children,
  onClick,
  href,
  disabled,
  tone = "neutral",
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  tone?: "neutral" | "danger";
}) {
  const className = cn(
    "grid size-8 shrink-0 touch-manipulation place-items-center rounded-lg text-[#526b6f] ring-1 ring-inset ring-[#142d3216] transition-colors hover:bg-[#eef4f2] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875] disabled:opacity-45 [&>svg]:size-4",
    tone === "danger" && "hover:bg-[#fbecec] hover:text-[#a23b3b]",
    tone === "neutral" && "hover:text-[#09645f]",
  );
  if (href) {
    return (
      <Link aria-label={label} className={className} href={href} title={label}>
        {children}
      </Link>
    );
  }
  return (
    <button
      aria-label={label}
      className={className}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

export function EditorialSearchField({
  name,
  defaultValue,
  placeholder,
  label,
  onChange,
}: {
  name: string;
  defaultValue?: string;
  placeholder: string;
  label: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -translate-y-1/2 text-[#526b6f] start-3"
        size={15}
      />
      <input
        aria-label={label}
        className={cn(editorialFieldClassName, "ps-9")}
        defaultValue={defaultValue}
        maxLength={64}
        name={name}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        placeholder={placeholder}
        type="search"
      />
    </div>
  );
}

// ---- Enum → tone helpers -------------------------------------------------

export function workflowTone(status: EditorialWorkflowStatus): ChipTone {
  switch (status) {
    case "published":
      return "green";
    case "in_review":
      return "amber";
    case "archived":
      return "slate";
    case "draft":
      return "slate";
  }
}

export function visibilityTone(visibility: EditorialVisibility): ChipTone {
  return visibility === "index" ? "teal" : "slate";
}

export function roleTone(role: EditorialRole): ChipTone {
  switch (role) {
    case "pillar":
      return "violet";
    case "cluster":
      return "teal";
    case "standalone":
      return "slate";
  }
}

/** The primary (first available) locale version for list summaries. */
export function primaryVersion(locales: {
  fr: EditorialLocaleVersion | null;
  ar: EditorialLocaleVersion | null;
  en: EditorialLocaleVersion | null;
}): EditorialLocaleVersion | null {
  return locales.fr ?? locales.ar ?? locales.en ?? null;
}

/**
 * FR ● Published / AR ● In review / EN ○ Missing.
 * A filled dot (coloured by workflow status) means the locale version exists; a
 * hollow ring means it is missing. Status is announced as text, never colour
 * alone. Locale codes stay LTR.
 */
export function LocaleReadiness({
  locales,
  compact = false,
}: {
  locales: {
    fr: EditorialLocaleVersion | null;
    ar: EditorialLocaleVersion | null;
    en: EditorialLocaleVersion | null;
  };
  compact?: boolean;
}) {
  const t = useTranslations("studio");
  const order: ("fr" | "ar" | "en")[] = ["fr", "ar", "en"];
  return (
    <ul className="flex flex-wrap items-center gap-1.5">
      {order.map((code) => {
        const value = locales[code];
        const statusLabel = value
          ? t(`status.${value.status}`)
          : t("readiness.missing");
        return (
          <li
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-1 ring-1 ring-inset ring-[#142d3216]"
            key={code}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-2 rounded-full",
                value
                  ? dotColors[workflowTone(value.status)]
                  : "border-[1.5px] border-[#9aaba8]",
              )}
            />
            <span
              className="text-[0.66rem] font-[760] tracking-[0.04em] text-[#3f5957] uppercase"
              dir="ltr"
              translate="no"
            >
              {code}
            </span>
            {compact ? (
              <span className="sr-only">{statusLabel}</span>
            ) : (
              <span className="text-[0.66rem] font-[620] text-[#526b6f]">
                {statusLabel}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

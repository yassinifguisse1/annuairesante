"use client";

import { Check, Copy, Link2, Lock, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  COMPANY_MEMBER_PERMISSIONS,
  PROFESSIONAL_MEMBER_PERMISSIONS,
  normalizeCompanyPermissions,
  normalizeProfessionalPermissions,
  type CompanyMemberPermission,
  type ProfessionalMemberPermission,
} from "@/domain/provider-team-permissions";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

type ProviderPermission = ProfessionalMemberPermission | CompanyMemberPermission;

const permissionKeyMap = {
  "listing.edit": "listingEdit",
  "listing.submit": "listingSubmit",
  "affiliations.manage": "affiliationsManage",
  "leads.manage": "leadsManage",
  "leads.assigned": "leadsAssigned",
  "team.view": "teamView",
  "team.manage": "teamManage",
} as const satisfies Record<ProviderPermission, string>;

export function usePermissionTranslationKey(permission: ProviderPermission) {
  return permissionKeyMap[permission];
}

/**
 * Compact permission chips rendered inside a team member row or pending
 * invitation card. Uses `<div>` + `<span>` rather than nested lists so parent
 * roster `<li>` counts remain exact.
 */
export function PermissionChipList({
  permissions,
  isOwner = false,
  custom = false,
}: {
  permissions: readonly ProviderPermission[];
  isOwner?: boolean;
  custom?: boolean;
}) {
  const t = useTranslations("provider.permissions");

  if (isOwner) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge className="border-[#b9ddd3] bg-[#eaf5f1] text-[#095d57]">
          <ShieldCheck aria-hidden="true" size={12} />
          {t("ownerFullAccess")}
        </Badge>
      </div>
    );
  }

  if (permissions.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-[#60767a]">{t("none")}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {custom && (
        <Badge className="border-[#d7c69c] bg-[#fdf6e6] text-[#7a5411]">
          {t("customBadge")}
        </Badge>
      )}
      {permissions.map((permission) => (
        <Badge
          className="border-[#d5e3df] bg-[#f4f8f6] text-[#29464b]"
          key={permission}
        >
          {t(`items.${permissionKeyMap[permission]}.label`)}
        </Badge>
      ))}
    </div>
  );
}

/**
 * Interactive checklist for choosing granular Professional permissions when
 * inviting a member or editing an existing member.
 */
export function ProfessionalPermissionsSelector({
  value,
  onChange,
  canGrantTeamManage,
  disabled = false,
  showReset = false,
  onReset,
}: {
  value: readonly ProfessionalMemberPermission[];
  onChange: (next: ProfessionalMemberPermission[]) => void;
  canGrantTeamManage: boolean;
  disabled?: boolean;
  showReset?: boolean;
  onReset?: () => void;
}) {
  const t = useTranslations("provider.permissions");
  const groupId = useId();
  const normalized = normalizeProfessionalPermissions(value);

  function toggle(permission: ProfessionalMemberPermission) {
    if (disabled) return;
    if (permission === "team.manage" && !canGrantTeamManage) return;
    const has = normalized.includes(permission);
    const next = has
      ? normalized.filter((item) => item !== permission)
      : [...normalized, permission];
    onChange(normalizeProfessionalPermissions(next));
  }

  return (
    <fieldset className="grid min-w-0 gap-2.5" disabled={disabled}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-[#142d32]">{t("heading")}</legend>
        {showReset && onReset && (
          <button
            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-[#09645f] hover:bg-[#edf5f1] focus-visible:outline-2 focus-visible:outline-[#087f78] disabled:opacity-50"
            disabled={disabled}
            onClick={onReset}
            type="button"
          >
            <RotateCcw aria-hidden="true" size={13} />
            {t("resetDefaults")}
          </button>
        )}
      </div>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        {PROFESSIONAL_MEMBER_PERMISSIONS.map((permission) => {
          const checked = normalized.includes(permission);
          const impliedByTeamManage =
            permission === "team.view" && normalized.includes("team.manage");
          const lockedOwnerOnly =
            permission === "team.manage" && !canGrantTeamManage;
          const itemDisabled = disabled || impliedByTeamManage || lockedOwnerOnly;
          const messageKey = permissionKeyMap[permission];
          const labelId = `${groupId}-${messageKey}-label`;
          const descId = `${groupId}-${messageKey}-desc`;

          return (
            <label
              className={cn(
                "flex min-h-12 items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                checked
                  ? "border-[#9bc9be] bg-[#edf6f3]"
                  : "border-[#dce6e3] bg-[#f9fbfa] hover:border-[#b9d3cc]",
                itemDisabled && "cursor-not-allowed opacity-70",
              )}
              key={permission}
            >
              <input
                aria-describedby={descId}
                aria-labelledby={labelId}
                checked={checked}
                className="mt-0.5 size-4 shrink-0 accent-[#09645f]"
                disabled={itemDisabled}
                onChange={() => toggle(permission)}
                type="checkbox"
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="font-semibold text-[#142d32]" id={labelId}>
                  {t(`items.${messageKey}.label`)}
                </span>
                <span className="text-xs leading-snug text-[#50676b]" id={descId}>
                  {lockedOwnerOnly
                    ? t("ownerOnlyGrant")
                    : impliedByTeamManage
                      ? t("includedWithTeamManage")
                      : t(`items.${messageKey}.professionalDescription`)}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-xs leading-5 text-[#50676b]">
        <Lock aria-hidden="true" className="mt-0.5 shrink-0 text-[#60767a]" size={13} />
        <span>{t("ownerOnlyNotice")}</span>
      </p>
    </fieldset>
  );
}

/**
 * Interactive checklist for choosing granular Company permissions when
 * inviting a member or editing an existing member.
 */
export function CompanyPermissionsSelector({
  value,
  onChange,
  canGrantTeamManage,
  disabled = false,
  showReset = false,
  onReset,
}: {
  value: readonly CompanyMemberPermission[];
  onChange: (next: CompanyMemberPermission[]) => void;
  canGrantTeamManage: boolean;
  disabled?: boolean;
  showReset?: boolean;
  onReset?: () => void;
}) {
  const t = useTranslations("provider.permissions");
  const groupId = useId();
  const normalized = normalizeCompanyPermissions(value);

  function toggle(permission: CompanyMemberPermission) {
    if (disabled) return;
    if (permission === "team.manage" && !canGrantTeamManage) return;
    const has = normalized.includes(permission);
    const next = has
      ? normalized.filter((item) => item !== permission)
      : [...normalized, permission];
    onChange(normalizeCompanyPermissions(next));
  }

  return (
    <fieldset className="grid min-w-0 gap-2.5" disabled={disabled}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-[#142d32]">{t("heading")}</legend>
        {showReset && onReset && (
          <button
            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-[#09645f] hover:bg-[#edf5f1] focus-visible:outline-2 focus-visible:outline-[#087f78] disabled:opacity-50"
            disabled={disabled}
            onClick={onReset}
            type="button"
          >
            <RotateCcw aria-hidden="true" size={13} />
            {t("resetDefaults")}
          </button>
        )}
      </div>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        {COMPANY_MEMBER_PERMISSIONS.map((permission) => {
          const impliedByLeadsManage =
            permission === "leads.assigned" && normalized.includes("leads.manage");
          const impliedByTeamManage =
            permission === "team.view" && normalized.includes("team.manage");
          const checked =
            normalized.includes(permission) || impliedByLeadsManage;
          const lockedOwnerOnly =
            permission === "team.manage" && !canGrantTeamManage;
          const itemDisabled =
            disabled || impliedByLeadsManage || impliedByTeamManage || lockedOwnerOnly;
          const messageKey = permissionKeyMap[permission];
          const labelId = `${groupId}-${messageKey}-label`;
          const descId = `${groupId}-${messageKey}-desc`;

          return (
            <label
              className={cn(
                "flex min-h-12 items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                checked
                  ? "border-[#9bc9be] bg-[#edf6f3]"
                  : "border-[#dce6e3] bg-[#f9fbfa] hover:border-[#b9d3cc]",
                itemDisabled && "cursor-not-allowed opacity-70",
              )}
              key={permission}
            >
              <input
                aria-describedby={descId}
                aria-labelledby={labelId}
                checked={checked}
                className="mt-0.5 size-4 shrink-0 accent-[#09645f]"
                disabled={itemDisabled}
                onChange={() => toggle(permission)}
                type="checkbox"
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="font-semibold text-[#142d32]" id={labelId}>
                  {t(`items.${messageKey}.label`)}
                </span>
                <span className="text-xs leading-snug text-[#50676b]" id={descId}>
                  {lockedOwnerOnly
                    ? t("ownerOnlyGrant")
                    : impliedByLeadsManage
                      ? t("includedWithLeadsManage")
                      : impliedByTeamManage
                        ? t("includedWithTeamManage")
                        : t(`items.${messageKey}.companyDescription`)}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-xs leading-5 text-[#50676b]">
        <Lock aria-hidden="true" className="mt-0.5 shrink-0 text-[#60767a]" size={13} />
        <span>{t("ownerOnlyNotice")}</span>
      </p>
    </fieldset>
  );
}

/**
 * Displays a freshly generated one-time invitation link with a copy button and
 * clear expiration/security guidance. The secret token only exists in memory
 * for this banner and is never persisted in the database.
 */
export function GeneratedInviteLinkBanner({
  email,
  invitationPath,
  expiresAt,
  onDismiss,
}: {
  email: string;
  invitationPath: string;
  expiresAt: number;
  onDismiss: () => void;
}) {
  const t = useTranslations("companyInvitation");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const fullUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${invitationPath}`
      : invitationPath;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className="grid gap-3 rounded-2xl border border-[#8ec4b7] bg-[#eef8f4] p-4 sm:p-5"
      role="status"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#d6efe6] text-[#095d57]">
            <Link2 aria-hidden="true" size={17} />
          </span>
          <div className="grid min-w-0 gap-1">
            <h3 className="text-sm font-semibold text-[#103835]">
              {t("linkReadyTitle", { email })}
            </h3>
            <p className="text-xs leading-5 text-[#355a57]">
              {t("linkReadyDescription", {
                email,
                date: formatDate(expiresAt, locale, {
                  dateStyle: "medium",
                  timeZone: "Africa/Casablanca",
                }),
              })}
            </p>
          </div>
        </div>
        <button
          aria-label={t("dismissLink")}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[#355a57] hover:bg-[#d6efe6] focus-visible:outline-2 focus-visible:outline-[#087f78]"
          onClick={onDismiss}
          type="button"
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label={t("invitationLink")}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#b4d8ce] bg-white px-3 font-mono text-xs text-[#142d32] outline-none focus:border-[#087f78]"
          dir="ltr"
          onFocus={(event) => event.currentTarget.select()}
          readOnly
          type="text"
          value={fullUrl}
        />
        <Button onClick={() => void copyLink()} type="button">
          {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
          {copied ? t("copiedLink") : t("copyLink")}
        </Button>
      </div>
    </div>
  );
}

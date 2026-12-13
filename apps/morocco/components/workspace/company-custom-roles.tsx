"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import {
  CompanyPermissionsSelector,
  PermissionChipList,
} from "@/components/workspace/provider-team-controls";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  MAXIMUM_COMPANY_CUSTOM_ROLES,
  MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH,
  type CompanyMemberPermission,
  type CompanyMemberRole,
} from "@/domain/provider-team-permissions";
import { getConvexErrorCode } from "@/lib/provider-errors";

export type CompanyCustomRole = NonNullable<
  FunctionReturnType<typeof api.companies.team.getCompanyTeam>
>["customRoles"][number];

const errorKeys = {
  DUPLICATE_COMPANY_CUSTOM_ROLE: "duplicate",
  RESERVED_COMPANY_CUSTOM_ROLE_NAME: "reserved",
  COMPANY_CUSTOM_ROLE_PERMISSIONS_REQUIRED: "permissionsRequired",
  COMPANY_CUSTOM_ROLE_IN_USE: "inUse",
  COMPANY_CUSTOM_ROLE_CHANGED: "changed",
  COMPANY_CUSTOM_ROLE_NOT_FOUND: "changed",
  COMPANY_OWNER_REQUIRED: "ownerRequired",
  ARCHIVED_COMPANY_IMMUTABLE: "archived",
} as const;

function useCustomRoleErrorMessage() {
  const t = useTranslations("provider.customRoles.errors");
  return (failure: unknown) => {
    const code = getConvexErrorCode(failure);
    if (code === "INVALID_COMPANY_CUSTOM_ROLE_NAME") {
      return t("invalidName", { maxLength: MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH });
    }
    if (code === "COMPANY_CUSTOM_ROLE_LIMIT") {
      return t("limit", { max: MAXIMUM_COMPANY_CUSTOM_ROLES });
    }
    const key =
      code && Object.hasOwn(errorKeys, code)
        ? errorKeys[code as keyof typeof errorKeys]
        : "generic";
    return t(key);
  };
}

// ---------------------------------------------------------------------------
// Role select
// ---------------------------------------------------------------------------

const customValuePrefix = "custom:";

export type CompanyRoleChoice<Role extends CompanyMemberRole> =
  | { role: Role; customRoleId?: undefined }
  | { role?: undefined; customRoleId: Id<"companyCustomRoles"> };

/** Native select listing the built-in roles, then the Company's custom roles. */
export function CompanyRoleSelect<Role extends CompanyMemberRole>({
  builtInRoles,
  className,
  customRoles,
  disabled,
  id,
  onChange,
  value,
}: {
  builtInRoles: readonly Role[];
  className: string;
  customRoles: readonly CompanyCustomRole[];
  disabled: boolean;
  id: string;
  onChange: (choice: CompanyRoleChoice<Role>) => void;
  value: CompanyRoleChoice<Role>;
}) {
  const t = useTranslations("provider.customRoles");
  const roleLabel = useTranslations("provider.role");
  const assignable = customRoles.filter((role) => role.canAssign);
  const selected =
    value.customRoleId === undefined
      ? value.role
      : `${customValuePrefix}${value.customRoleId}`;
  const missing =
    value.customRoleId !== undefined &&
    !assignable.some((role) => role.customRoleId === value.customRoleId);

  return (
    <select
      className={className}
      disabled={disabled}
      id={id}
      onChange={(event) => {
        const next = event.currentTarget.value;
        const role = builtInRoles.find((entry) => entry === next);
        if (role !== undefined) {
          onChange({ role });
          return;
        }
        const customRole = assignable.find(
          (entry) => `${customValuePrefix}${entry.customRoleId}` === next,
        );
        if (customRole) onChange({ customRoleId: customRole.customRoleId });
      }}
      value={selected}
    >
      {builtInRoles.map((role: CompanyMemberRole) => (
        <option key={role} value={role}>
          {roleLabel(role)}
        </option>
      ))}
      {(assignable.length > 0 || missing) && (
        <optgroup label={t("title")}>
          {missing && (
            <option disabled value={selected}>
              {t("unavailableOption")}
            </option>
          )}
          {assignable.map((role) => (
            <option
              key={role.customRoleId}
              value={`${customValuePrefix}${role.customRoleId}`}
            >
              {role.name}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}

// ---------------------------------------------------------------------------
// Create / edit form
// ---------------------------------------------------------------------------

/**
 * Name and permissions of one custom role. Rendered as a group, not a `<form>`,
 * because it also opens inside the invitation and membership forms.
 */
export function CustomRoleFields({
  companyId,
  customRole,
  onCancel,
  onSaved,
}: {
  companyId: Id<"companies">;
  customRole?: CompanyCustomRole;
  onCancel: () => void;
  onSaved: (customRoleId: Id<"companyCustomRoles">) => void;
}) {
  const t = useTranslations("provider.customRoles");
  const errorMessage = useCustomRoleErrorMessage();
  const create = useMutation(api.companies.customRoles.create);
  const update = useMutation(api.companies.customRoles.update);
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const [name, setName] = useState(customRole?.name ?? "");
  const [permissions, setPermissions] = useState<CompanyMemberPermission[]>(
    () => [...(customRole?.permissions ?? [])],
  );
  // The version being edited, so a concurrent change is refused, not overwritten.
  const [expectedUpdatedAt] = useState(customRole?.updatedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => nameRef.current?.focus(), []);

  async function save() {
    if (saving.current) return;
    if (name.trim().length === 0) {
      setError(t("errors.invalidName", { maxLength: MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH }));
      nameRef.current?.focus();
      return;
    }
    if (permissions.length === 0) {
      setError(t("errors.permissionsRequired"));
      return;
    }
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      if (customRole !== undefined && expectedUpdatedAt !== undefined) {
        await update({
          companyId,
          customRoleId: customRole.customRoleId,
          name,
          permissions,
          expectedUpdatedAt,
        });
        onSaved(customRole.customRoleId);
      } else {
        onSaved(await create({ companyId, name, permissions }));
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function handleNameKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    // Save the role rather than submitting a surrounding form.
    event.preventDefault();
    void save();
  }

  return (
    <div
      aria-busy={busy || undefined}
      aria-labelledby={`${id}-title`}
      className="grid min-w-0 gap-4 rounded-xl border border-[#b9ddd3] bg-[#fafcfb] p-3.5 sm:p-4"
      role="group"
    >
      <h3 className="text-sm font-semibold wrap-anywhere text-[#142d32]" id={`${id}-title`}>
        {customRole ? t("editRole", { name: customRole.name }) : t("createTitle")}
      </h3>
      <div className="grid min-w-0 gap-1.5">
        <label className="text-sm font-semibold text-[#142d32]" htmlFor={`${id}-name`}>
          {t("name")}
        </label>
        <input
          aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
          autoComplete="off"
          className={fieldClassName}
          dir="auto"
          disabled={busy}
          id={`${id}-name`}
          maxLength={MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={handleNameKeyDown}
          ref={nameRef}
          type="text"
          value={name}
        />
        <p className="text-xs leading-5 text-[#50676b]" id={`${id}-help`}>
          {t("nameHelp")}
        </p>
      </div>
      <CompanyPermissionsSelector
        canGrantTeamManage
        disabled={busy}
        onChange={(next) => {
          setPermissions(next);
          setError(null);
        }}
        value={permissions}
      />
      {customRole && (
        <p className="text-xs leading-5 text-[#50676b]">{t("applyNotice")}</p>
      )}
      {error && (
        <p className="text-sm font-medium text-[#942529]" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button disabled={busy} onClick={() => void save()} type="button">
          {t(busy ? "saving" : customRole ? "save" : "create")}
        </Button>
        <Button disabled={busy} onClick={onCancel} type="button" variant="ghost">
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}

/** Owner entry point that creates a custom role in place and hands back its id. */
export function CreateCustomRole({
  companyId,
  customRoleCount,
  disabled = false,
  onCreated,
}: {
  companyId: Id<"companies">;
  customRoleCount: number;
  disabled?: boolean;
  onCreated?: (customRoleId: Id<"companyCustomRoles">) => void;
}) {
  const t = useTranslations("provider.customRoles");
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const limitReached = customRoleCount >= MAXIMUM_COMPANY_CUSTOM_ROLES;

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="grid min-w-0 gap-2.5">
      <button
        aria-expanded={open}
        className="inline-flex min-h-9 items-center gap-1.5 justify-self-start rounded-lg border border-[#d0dfd9] bg-[#f7faf9] px-3 py-1.5 text-xs font-semibold text-[#1c4b47] transition-colors hover:bg-[#ebf4f1] focus-visible:outline-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled || (limitReached && !open)}
        onClick={() => setOpen((value) => !value)}
        ref={triggerRef}
        type="button"
      >
        <Plus aria-hidden="true" size={14} />
        {t("createRole")}
      </button>
      {limitReached && !open && (
        <p className="text-xs leading-5 text-[#50676b]">
          {t("errors.limit", { max: MAXIMUM_COMPANY_CUSTOM_ROLES })}
        </p>
      )}
      {open && (
        <CustomRoleFields
          companyId={companyId}
          onCancel={close}
          onSaved={(customRoleId) => {
            close();
            onCreated?.(customRoleId);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Owner section
// ---------------------------------------------------------------------------

export function CompanyCustomRoles({
  companyId,
  customRoles,
}: {
  companyId: Id<"companies">;
  customRoles: readonly CompanyCustomRole[];
}) {
  const t = useTranslations("provider.customRoles");
  const titleId = useId();
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <Card aria-labelledby={titleId} role="region">
      <CardContent className="grid min-w-0 gap-4">
        <div className="grid gap-1">
          <h2 className="font-semibold text-[#142d32]" id={titleId}>{t("title")}</h2>
          <CardDescription>{t("description")}</CardDescription>
        </div>
        {customRoles.length === 0 ? (
          <p className="text-sm text-[#50676b]">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-[#dce6e3]">
            {customRoles.map((role) => (
              <CustomRoleRow
                companyId={companyId}
                customRole={role}
                key={role.customRoleId}
                onFeedback={setFeedback}
              />
            ))}
          </ul>
        )}
        <CreateCustomRole
          companyId={companyId}
          customRoleCount={customRoles.length}
          onCreated={() => setFeedback(t("created"))}
        />
        <output className="text-sm font-medium text-[#09645f] empty:hidden">{feedback}</output>
      </CardContent>
    </Card>
  );
}

function CustomRoleRow({
  companyId,
  customRole,
  onFeedback,
}: {
  companyId: Id<"companies">;
  customRole: CompanyCustomRole;
  onFeedback: (message: string | null) => void;
}) {
  const t = useTranslations("provider.customRoles");
  const errorMessage = useCustomRoleErrorMessage();
  const remove = useMutation(api.companies.customRoles.remove);
  const [editing, setEditing] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const { name } = customRole;

  function close() {
    setEditing(false);
    editRef.current?.focus();
  }

  return (
    <li className="grid min-w-0 gap-3 py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 flex-1 gap-1.5 text-sm">
          <p className="font-semibold wrap-anywhere text-[#142d32]"><bdi>{name}</bdi></p>
          <p className="text-[#50676b]">{t("memberCount", { count: customRole.memberCount })}</p>
          <PermissionChipList permissions={customRole.permissions} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            aria-expanded={editing}
            aria-label={t("editRole", { name })}
            onClick={() => {
              onFeedback(null);
              setEditing((value) => !value);
            }}
            ref={editRef}
            type="button"
            variant="outline"
          >
            {t("edit")}
          </Button>
          <ApprovalDialog
            cancelLabel={t("cancel")}
            confirmLabel={t("deleteConfirm")}
            description={t("deleteDescription")}
            destructive
            getErrorMessage={errorMessage}
            onConfirm={async () => {
              onFeedback(null);
              await remove({
                companyId,
                customRoleId: customRole.customRoleId,
                expectedUpdatedAt: customRole.updatedAt,
              });
              onFeedback(t("deleted"));
            }}
            title={t("deleteTitle", { name })}
            triggerAriaLabel={t("deleteRole", { name })}
            triggerLabel={t("delete")}
          />
        </div>
      </div>
      {editing && (
        <CustomRoleFields
          companyId={companyId}
          customRole={customRole}
          onCancel={close}
          onSaved={() => {
            close();
            onFeedback(t("updated"));
          }}
        />
      )}
    </li>
  );
}

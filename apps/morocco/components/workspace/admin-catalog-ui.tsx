"use client";

import { LoaderCircle, Pencil, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { cn } from "@/lib/utils";

export type CatalogStatus = "active" | "inactive" | "archived";
export type CatalogStatusFilter = CatalogStatus | "";
export type CatalogField = {
  name: string;
  label: string;
  required?: boolean;
  dir?: "ltr" | "rtl" | "auto";
  type?: "text" | "number" | "select";
  options?: ReadonlyArray<{ value: string; label: string }>;
  maxLength?: number;
  readOnly?: boolean;
};

export function CatalogStatusBadge({ status }: { status: CatalogStatus }) {
  const t = useTranslations("adminConfiguration.common");
  const active = status === "active";
  return (
    <Badge className={active ? "border-[#bbdbce] bg-[#edf7f3] text-[#155e57]" : "border-[#dce6e3] bg-[#f3f6f5] text-[#37545a]"}>
      {t(`statuses.${status}`)}
    </Badge>
  );
}

export function CatalogFilters({ search, status, onSearchChange, onStatusChange, children }: {
  search: string;
  status: CatalogStatusFilter;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: CatalogStatusFilter) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("adminConfiguration.common");
  return (
    <Card className="flex flex-wrap items-end gap-x-4 gap-y-3 p-4">
      <label className="grid min-w-0 flex-[1_1_14rem] gap-1.5 text-sm font-semibold text-[#29464b]">
        {t("search")}
        <span className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#50676b]" size={16} />
          <input
            className={cn(fieldClassName, "ps-9")}
            dir="auto"
            maxLength={120}
            onChange={(event) => onSearchChange(event.currentTarget.value)}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={search}
          />
        </span>
      </label>
      <label className="grid min-w-0 flex-[1_1_10rem] gap-1.5 text-sm font-semibold text-[#29464b]">
        {t("status")}
        <select
          className={fieldClassName}
          onChange={(event) => onStatusChange(event.currentTarget.value as CatalogStatusFilter)}
          value={status}
        >
          <option value="">{t("allStatuses")}</option>
          <option value="active">{t("statuses.active")}</option>
          <option value="inactive">{t("statuses.inactive")}</option>
          <option value="archived">{t("statuses.archived")}</option>
        </select>
      </label>
      {children}
    </Card>
  );
}

export function CatalogDialog({
  label, title, submitLabel, fields, initialValues, onSubmit, describeError,
  mode = "create", disabled, description, triggerAriaLabel, onOpenChange,
}: {
  label: string;
  title: string;
  submitLabel: string;
  fields: CatalogField[];
  initialValues?: Record<string, string>;
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  describeError?: (error: unknown) => string | undefined;
  mode?: "create" | "edit";
  disabled?: boolean | undefined;
  description?: string | undefined;
  triggerAriaLabel?: string | undefined;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("adminConfiguration.common");
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const openedValues = useRef<Record<string, string>>({});
  const titleId = useId();
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const Icon = mode === "create" ? Plus : Pencil;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const values = new FormData(event.currentTarget);
      await onSubmit({
        ...openedValues.current,
        ...Object.fromEntries(fields.map(({ name }) => [name, String(values.get(name) ?? "")])),
      });
      dialog.current?.close();
    } catch (cause) {
      setError(describeError?.(cause) ?? t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        aria-label={triggerAriaLabel}
        className="justify-self-start"
        disabled={disabled}
        onClick={() => {
          openedValues.current = initialValues ?? {};
          form.current?.reset();
          setError(undefined);
          dialog.current?.showModal();
          onOpenChange?.(true);
        }}
        variant={mode === "edit" ? "outline" : "default"}
      >
        <Icon aria-hidden="true" />{label}
      </Button>
      <dialog
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] overscroll-contain rounded-2xl border border-[#dce6e3] bg-white p-0 text-[#142d32] shadow-xl backdrop:bg-[#142d3266]"
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        onClose={() => onOpenChange?.(false)}
        ref={dialog}
      >
        <form aria-busy={busy} className="grid gap-5 p-5 sm:p-6" onSubmit={submit} ref={form}>
          <header className="grid gap-1.5">
            <h2 className="text-xl font-semibold" id={titleId}>{title}</h2>
            {description && <p className="text-sm leading-6 text-[#50676b]" id={descriptionId}>{description}</p>}
          </header>
          <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2" disabled={busy}>
            {fields.map((field) => (
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]" key={field.name}>
                {field.label}
                {field.type === "select" ? (
                  <select
                    className={fieldClassName}
                    defaultValue={initialValues?.[field.name] ?? ""}
                    disabled={field.readOnly}
                    name={field.name}
                    required={field.required}
                  >
                    <option disabled value="">{t("selectOption")}</option>
                    {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                ) : (
                  <input
                    autoComplete="off"
                    className={fieldClassName}
                    defaultValue={initialValues?.[field.name] ?? ""}
                    dir={field.dir}
                    maxLength={field.maxLength}
                    name={field.name}
                    readOnly={field.readOnly}
                    required={field.required}
                    type={field.type ?? "text"}
                  />
                )}
              </label>
            ))}
          </fieldset>
          {error && <p className="text-sm font-semibold text-[#913838]" role="alert">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <Button disabled={busy} onClick={() => dialog.current?.close()} variant="outline">{t("cancel")}</Button>
            <Button disabled={busy} type="submit">
              {busy && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
              {busy ? t("saving") : submitLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

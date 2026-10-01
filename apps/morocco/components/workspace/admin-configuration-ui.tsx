"use client";

import { Archive, LoaderCircle, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import {
  AdminEmptyState,
  AdminOperationsHeader,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { cn } from "@/lib/utils";

export type ConfigurationTab = { key: string; label: string };
export type ConfigurationField = {
  key: string;
  label: string;
  required?: boolean;
  dir?: "ltr" | "rtl";
  type?: "text" | "number" | "select";
  options?: ReadonlyArray<{ value: string; label: string }>;
  readOnly?: boolean;
};

const controlClass =
  "min-h-11 w-full rounded-xl border border-[#142d3220] bg-white px-3 text-sm text-[#173d3d] outline-none transition-[border-color,box-shadow] focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820] disabled:bg-[#f4f7f6] disabled:text-[#6b8185]";
const secondaryButton =
  "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl border border-[#142d3220] bg-white px-3.5 text-sm font-[700] text-[#29464b] transition-colors hover:bg-[#f3f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:opacity-60";
const primaryButton =
  "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#087f78] px-4 text-sm font-[740] text-white transition-colors hover:bg-[#066e68] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:opacity-60";

export function AdminConfigurationFrame({
  eyebrow,
  title,
  description,
  tabs,
  activeTab,
  onTabChange,
  controls,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  tabs: ConfigurationTab[];
  activeTab: string;
  onTabChange: (key: string) => void;
  controls?: ReactNode;
  children: ReactNode;
}) {
  const common = useTranslations("adminConfiguration.common");
  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <AdminOperationsHeader
        aside={
          <span className="inline-flex min-h-8 items-center rounded-full bg-[#eef7f4] px-3 text-xs font-[740] text-[#09645f] ring-1 ring-inset ring-[#087f7825]">
            {common("activeOnly")}
          </span>
        }
        description={description}
        eyebrow={eyebrow}
        title={title}
      />
      <section aria-label={common("activeOnly")} className="grid gap-3">
        <div className="overflow-x-auto overscroll-x-contain pb-1">
          <div className="inline-flex min-w-full gap-1 rounded-xl bg-[#eaf1ef] p-1 sm:min-w-0" role="tablist">
            {tabs.map((tab) => (
              <button
                aria-controls="admin-configuration-panel"
                aria-selected={activeTab === tab.key}
                className={cn(
                  "min-h-10 shrink-0 touch-manipulation rounded-lg px-3 text-sm font-[690] transition-colors focus-visible:outline-3 focus-visible:outline-[#087f7875]",
                  activeTab === tab.key
                    ? "bg-white text-[#09645f] shadow-sm"
                    : "text-[#526b6f] hover:bg-white/60 hover:text-[#173d3d]",
                )}
                key={tab.key}
                id={`admin-configuration-tab-${tab.key}`}
                onClick={() => onTabChange(tab.key)}
                role="tab"
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs leading-5 text-[#6b8185]">{common("activeOnlyHint")}</p>
      </section>
      <div aria-labelledby={`admin-configuration-tab-${activeTab}`} className="grid gap-5" id="admin-configuration-panel" role="tabpanel">
        {controls}
        {children}
      </div>
    </div>
  );
}

export function ConfigurationRecordList({
  records,
  emptyDescription,
  renderEdit,
  onArchive,
}: {
  records: Array<{ id: string; title: string; subtitle?: string; meta?: string }>;
  emptyDescription: string;
  renderEdit?: (id: string) => ReactNode;
  onArchive?: (id: string) => Promise<void>;
}) {
  const t = useTranslations("adminConfiguration.common");
  if (records.length === 0) {
    return <AdminEmptyState description={emptyDescription} title={t("empty")} />;
  }
  return (
    <section className={cn(adminOperationsSurface, "overflow-hidden")}>
      <ul className="divide-y divide-[#142d3212]">
        {records.map((record) => (
          <li className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" key={record.id}>
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 className="min-w-0 break-words text-sm font-[740] text-[#1b3034]">{record.title}</h2>
                <AdminStatusBadge status="active">{t("active")}</AdminStatusBadge>
              </div>
              {record.subtitle ? <p className="mt-1 break-words text-sm text-[#526b6f]" dir="auto">{record.subtitle}</p> : null}
              {record.meta ? <p className="mt-1 break-all font-mono text-[0.68rem] text-[#75898c]" dir="ltr" translate="no">{record.meta}</p> : null}
            </div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              {renderEdit ? renderEdit(record.id) : null}
              {onArchive ? (
                <ApprovalDialog
                  cancelLabel={t("cancel")}
                  confirmLabel={t("confirmArchive")}
                  description={t("archiveDescription")}
                  errorLabel={t("error")}
                  onConfirm={() => onArchive(record.id)}
                  title={t("archiveTitle")}
                  triggerLabel={t("archive")}
                />
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ConfigurationDialog({
  openLabel,
  title,
  fields,
  initialValues = {},
  submitLabel,
  onSubmit,
  triggerIcon = true,
}: {
  openLabel: string;
  title: string;
  fields: ConfigurationField[];
  initialValues?: Record<string, string>;
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<void>;
  triggerIcon?: boolean;
}) {
  const t = useTranslations("adminConfiguration.common");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(false);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    try {
      await onSubmit(values);
      dialogRef.current?.close();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className={triggerIcon ? primaryButton : secondaryButton} onClick={() => dialogRef.current?.showModal()} type="button">
        {triggerIcon ? <Plus aria-hidden="true" size={16} /> : null}{openLabel}
      </button>
      <dialog aria-labelledby={titleId} className="m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] overscroll-contain rounded-2xl border border-[#142d3220] bg-white p-0 text-[#142d32] shadow-[0_28px_90px_rgba(20,45,50,0.3)] backdrop:bg-[#142d3266]" ref={dialogRef}>
        <form className="grid max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-7" onSubmit={submit}>
          <h2 className="text-pretty text-2xl font-[620] tracking-[-0.035em]" id={titleId}>{title}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <label className={cn("grid gap-1.5 text-sm font-[690] text-[#29464b]", ["nameFr", "nameAr", "nameEn"].includes(field.key) ? "" : "sm:col-span-1")} key={field.key}>
                <span>{field.label}{field.required ? <span aria-hidden="true"> *</span> : null}</span>
                {field.type === "select" ? (
                  <select className={controlClass} defaultValue={initialValues[field.key] ?? ""} disabled={field.readOnly} name={field.key} required={field.required}>
                    <option value="">{t("selectParent")}</option>
                    {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                ) : (
                  <input
                    autoComplete="off"
                    className={controlClass}
                    defaultValue={initialValues[field.key] ?? ""}
                    dir={field.dir}
                    disabled={field.readOnly}
                    inputMode={field.type === "number" ? "numeric" : undefined}
                    name={field.key}
                    required={field.required}
                    type={field.type ?? "text"}
                  />
                )}
              </label>
            ))}
          </div>
          {error ? <p aria-live="polite" className="mt-4 text-sm font-[650] text-[#913838]">{t("error")}</p> : null}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <button className={secondaryButton} disabled={busy} onClick={() => dialogRef.current?.close()} type="button">{t("cancel")}</button>
            <button className={primaryButton} disabled={busy} type="submit">
              {busy ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={16} /> : triggerIcon ? <Plus aria-hidden="true" size={16} /> : <Pencil aria-hidden="true" size={16} />}
              {busy ? t("saving") : submitLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function ConfigurationToolbar({ children }: { children: ReactNode }) {
  return <div className={cn(adminOperationsSurface, "flex flex-col gap-3 p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4")}>{children}</div>;
}

export function ArchiveIconLabel({ children }: { children: ReactNode }) {
  return <><Archive aria-hidden="true" size={15} />{children}</>;
}

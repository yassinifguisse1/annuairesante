"use client";

import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ComponentProps } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Card, CardContent } from "@/components/ui/card";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { providerErrorMessageKey } from "@/lib/provider-errors";

type Action = "add" | "save";
type Feedback = { kind: "success" | "error"; message: string };

export function useSettingsAction() {
  const t = useTranslations("provider");
  const working = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function run(
    action: Action,
    operation: () => Promise<unknown>,
    key: string = action,
  ) {
    if (working.current) return false;
    working.current = true;
    setPending(key);
    setFeedback(null);
    try {
      await operation();
      setFeedback({
        kind: "success",
        message: t(action === "add" ? "settings.added" : "saved"),
      });
      return true;
    } catch (error) {
      setFeedback({
        kind: "error",
        message: t(providerErrorMessageKey(error)),
      });
      return false;
    } finally {
      working.current = false;
      setPending(null);
    }
  }

  return {
    pending,
    busy: pending !== null,
    feedback,
    run,
    clear: () => setFeedback(null),
    removed: () =>
      setFeedback({ kind: "success", message: t("settings.removed") }),
  };
}

export function SettingsFeedback({ feedback }: { feedback: Feedback | null }) {
  if (feedback === null) return null;
  const error = feedback.kind === "error";
  const Icon = error ? CircleAlert : Check;

  return (
    <p
      className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${error ? "bg-[#fff1f1] text-[#872e2e]" : "bg-[#eaf6ef] text-[#126044]"}`}
      role={error ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
      {feedback.message}
    </p>
  );
}

export function SettingsActionButton({
  pending,
  action,
  disabled,
  children,
  className = primaryButtonClassName,
  type = "button",
  ...props
}: ComponentProps<"button"> & { action: Action; pending: boolean }) {
  const t = useTranslations("provider");
  return (
    <button
      className={`${className} active:scale-[0.96] motion-reduce:active:scale-100`}
      disabled={disabled || pending}
      type={type}
      {...props}
    >
      {pending && (
        <LoaderCircle
          aria-hidden="true"
          className="shrink-0 animate-spin motion-reduce:animate-none"
          size={16}
        />
      )}
      {pending ? t(action === "add" ? "settings.adding" : "saving") : children}
    </button>
  );
}

export function SettingsRemoveButton({
  name,
  disabled,
  onRemove,
  onRemoved,
}: {
  name: string;
  disabled: boolean;
  onRemove: () => Promise<unknown>;
  onRemoved: () => void;
}) {
  const t = useTranslations("provider");
  return (
    <ApprovalDialog
      cancelLabel={t("settings.cancel")}
      confirmLabel={t("remove")}
      description={t("settings.removeDescription")}
      destructive
      disabled={disabled}
      getErrorMessage={(error) => t(providerErrorMessageKey(error))}
      onConfirm={async () => {
        await onRemove();
        onRemoved();
      }}
      pendingLabel={t("settings.removing")}
      title={t("settings.removeTitle", { name })}
      triggerAriaLabel={t("settings.removeTitle", { name })}
      triggerLabel={t("remove")}
    />
  );
}

export function SettingsLoading() {
  const t = useTranslations("provider");
  return (
    <Card>
      <CardContent className="grid gap-4 py-5">
        <p
          className="flex items-center gap-2 text-sm font-medium text-[#50676b]"
          role="status"
        >
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
            size={16}
          />
          {t("settings.loading")}
        </p>
        <div aria-hidden="true" className="grid gap-3">
          <div className="h-3 w-28 rounded-full bg-[#e6efec]" />
          <div className="h-11 rounded-xl bg-[#f0f5f3]" />
          <div className="h-11 rounded-xl bg-[#f0f5f3]" />
        </div>
      </CardContent>
    </Card>
  );
}

export function SettingsSelect({
  label,
  loading,
  empty,
  placeholder,
  disabled,
  children,
  ...props
}: ComponentProps<"select"> & {
  label: string;
  loading?: boolean;
  empty?: boolean;
  placeholder?: string | undefined;
}) {
  const t = useTranslations("provider");
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
      {label}
      <select
        aria-busy={loading}
        className={`${fieldClassName} disabled:opacity-60`}
        disabled={disabled || loading || (empty && !props.value)}
        {...props}
      >
        <option value="">
          {loading
            ? t("settings.loadingOptions")
            : empty
              ? t("settings.noOptions")
              : (placeholder ?? t("selectPlaceholder"))}
        </option>
        {children}
      </select>
    </label>
  );
}

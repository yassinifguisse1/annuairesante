"use client";

import { useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";

import {
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";

export function ApprovalDialog({
  triggerLabel,
  title,
  description,
  cancelLabel,
  confirmLabel,
  pendingLabel,
  destructive = false,
  triggerVariant = "primary",
  triggerAriaLabel,
  disabled = false,
  getErrorMessage,
  onConfirm,
}: {
  triggerLabel: string;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  pendingLabel?: string;
  destructive?: boolean;
  triggerVariant?: "primary" | "secondary";
  triggerAriaLabel?: string;
  disabled?: boolean;
  getErrorMessage?: (error: unknown) => string;
  onConfirm: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  function dismiss() {
    if (!saving.current) dialogRef.current?.close();
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={triggerAriaLabel}
        className={
          destructive
            ? "min-h-11 rounded-lg px-3 text-sm font-semibold text-[#9b2c2c] hover:bg-[#fff1f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b2c2c] disabled:opacity-50"
            : triggerVariant === "secondary"
              ? secondaryButtonClassName
              : primaryButtonClassName
        }
        disabled={disabled}
        onClick={() => {
          setError(null);
          dialogRef.current?.showModal();
        }}
        type="button"
      >
        {triggerLabel}
      </button>
      <dialog
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden bg-transparent p-4 text-[#142d32] open:grid backdrop:bg-[#142d3266]"
        onCancel={(event) => {
          if (saving.current) event.preventDefault();
        }}
        ref={dialogRef}
      >
        <div className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[1.35rem] border border-[#142d3220] bg-white p-6 shadow-[0_28px_90px_rgba(20,45,50,0.3)] min-[560px]:p-7">
          <h2
            className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-2xl font-medium tracking-[-0.035em] text-[#171d1f] [text-wrap:balance]"
            id={titleId}
          >
            {title}
          </h2>
          <p
            className="mt-3 text-sm leading-6 text-[#567176]"
            id={descriptionId}
          >
            {description}
          </p>
          {error && (
            <p
              className="mt-3 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              onClick={dismiss}
              type="button"
            >
              {cancelLabel}
            </button>
            <button
              className={
                destructive ? dangerButtonClassName : primaryButtonClassName
              }
              disabled={busy}
              onClick={() => {
                if (saving.current) return;
                saving.current = true;
                setBusy(true);
                setError(null);
                void onConfirm()
                  .then(() => {
                    dialogRef.current?.close();
                  })
                  .catch((caught: unknown) => {
                    if (getErrorMessage) setError(getErrorMessage(caught));
                  })
                  .finally(() => {
                    saving.current = false;
                    setBusy(false);
                  });
              }}
              type="button"
            >
              {busy && pendingLabel && (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                  size={16}
                />
              )}
              {busy ? (pendingLabel ?? confirmLabel) : confirmLabel}
            </button>
          </div>
        </div>
        <button
          aria-hidden="true"
          className="absolute inset-0 size-full bg-transparent"
          disabled={busy}
          onClick={dismiss}
          onPointerDown={(event) => event.preventDefault()}
          tabIndex={-1}
          type="button"
        />
      </dialog>
    </>
  );
}

"use client";

import { useId, useRef, useState } from "react";

import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";

export function ReasonConfirmDialog({
  triggerLabel,
  triggerClassName,
  title,
  description,
  reasonLabel,
  reasonError,
  cancelLabel,
  confirmLabel,
  confirmClassName,
  disabled = false,
  minLength = 1,
  maxLength,
  getErrorMessage,
  onConfirm,
}: {
  triggerLabel: string;
  triggerClassName: string;
  title: string;
  description: string;
  reasonLabel: string;
  reasonError: string;
  cancelLabel: string;
  confirmLabel: string;
  confirmClassName: string;
  disabled?: boolean;
  minLength?: number;
  maxLength?: number;
  getErrorMessage?: (error: unknown) => string;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const reasonId = useId();
  const errorId = useId();
  const trimmed = reason.trim();
  const invalid = trimmed.length < minLength || (maxLength !== undefined && trimmed.length > maxLength);

  function close() {
    if (busy) return;
    dialogRef.current?.close();
    setReason("");
    setShowError(false);
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        className={triggerClassName}
        disabled={disabled}
        onClick={() => dialogRef.current?.showModal()}
        type="button"
      >
        {triggerLabel}
      </button>
      <dialog
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden bg-transparent p-4 text-[#142d32] open:grid backdrop:bg-[#142d3266]"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onClose={() => {
          setReason("");
          setShowError(false);
          setActionError(null);
        }}
        ref={dialogRef}
      >
        <form
          className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[1.35rem] border border-[#142d3220] bg-white p-6 shadow-[0_28px_90px_rgba(20,45,50,0.3)] min-[560px]:p-7"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            if (invalid) {
              setShowError(true);
              return;
            }
            setBusy(true);
            setShowError(false);
            setActionError(null);
            void onConfirm(trimmed)
              .then(() => {
                dialogRef.current?.close();
                setReason("");
              })
              .catch((caught: unknown) => {
                if (getErrorMessage) setActionError(getErrorMessage(caught));
              })
              .finally(() => {
                setBusy(false);
              });
          }}
        >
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
          <label className="mt-5 grid gap-1.5" htmlFor={reasonId}>
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
              {reasonLabel}
            </span>
            <textarea
              aria-describedby={showError && invalid ? errorId : undefined}
              aria-invalid={showError && invalid}
              className={`${fieldClassName} min-h-24 py-3`}
              disabled={busy}
              id={reasonId}
              maxLength={maxLength}
              onChange={(event) => {
                setReason(event.target.value);
                if (showError) setShowError(false);
              }}
              value={reason}
            />
          </label>
          {showError && invalid ? (
            <p
              className="mt-2 text-sm font-semibold text-[#9b2c2c]"
              id={errorId}
              role="alert"
            >
              {reasonError}
            </p>
          ) : null}
          {actionError && <p className="mt-2 text-sm font-semibold text-[#9b2c2c]" role="alert">{actionError}</p>}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              onClick={close}
              type="button"
            >
              {cancelLabel}
            </button>
            <button
              className={confirmClassName}
              disabled={busy}
              type="submit"
            >
              {confirmLabel}
            </button>
          </div>
        </form>
        <button
          aria-label={cancelLabel}
          className="absolute inset-0 size-full bg-transparent"
          disabled={busy}
          onClick={close}
          tabIndex={-1}
          type="button"
        />
      </dialog>
    </>
  );
}

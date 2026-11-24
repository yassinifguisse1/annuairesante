"use client";

import { useId, useRef, useState } from "react";

import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";

export function ApprovalDialog({
  triggerLabel,
  title,
  description,
  cancelLabel,
  confirmLabel,
  disabled = false,
  getErrorMessage,
  onConfirm,
}: {
  triggerLabel: string;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  disabled?: boolean;
  getErrorMessage?: (error: unknown) => string;
  onConfirm: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <>
      <button
        aria-haspopup="dialog"
        className={primaryButtonClassName}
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
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overscroll-contain rounded-[1.35rem] border border-[#142d3220] bg-white p-0 text-[#142d32] shadow-[0_28px_90px_rgba(20,45,50,0.3)] backdrop:bg-[#142d3266]"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !busy) {
            event.currentTarget.close();
          }
        }}
        ref={dialogRef}
      >
        <div className="p-6 min-[560px]:p-7">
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
          {error && <p className="mt-3 text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              onClick={() => dialogRef.current?.close()}
              type="button"
            >
              {cancelLabel}
            </button>
            <button
              className={primaryButtonClassName}
              disabled={busy}
              onClick={() => {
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
                    setBusy(false);
                  });
              }}
              type="button"
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

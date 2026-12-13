"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { ImageUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { SettingsCardSkeleton } from "@/components/loading/account-skeletons";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  SettingsActionButton,
  SettingsFeedback,
  SettingsRemoveButton,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ProfileImageTarget } from "@/convex/listingMedia/validators";
import { prepareImage } from "@/lib/prepare-image";

/**
 * Photo (Professional) or logo (Company) editor: preview, replace, remove.
 * The file is resized here when needed; the server checks its bytes. Changing the image does not affect verification.
 */
export function ProfileImageSettings({ target }: Readonly<{ target: ProfileImageTarget }>) {
  const t = useTranslations("provider.media");
  const provider = useTranslations("provider");
  const isCompany = target.kind === "company";
  const data = useQuery(api.listingMedia.queries.getManagedProfileImage, { target });
  const generateUploadUrl = useMutation(api.listingMedia.mutations.generateProfileImageUploadUrl);
  const setProfileImage = useAction(api.listingMedia.actions.setProfileImage);
  const removeProfileImage = useMutation(api.listingMedia.mutations.removeProfileImage);
  const action = useSettingsAction();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{ file: File; preview: string } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const file = selection?.file ?? null;
  const preview = selection?.preview ?? null;

  // Release the blob URL of the current preview when it changes or on unmount.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function setFile(next: File | null) {
    setSelection(next === null ? null : { file: next, preview: URL.createObjectURL(next) });
  }

  if (data === undefined) return <SettingsCardSkeleton name="provider-profile-image" rows={2} />;
  if (data === null) return null;

  const title = t(isCompany ? "logoTitle" : "photoTitle");

  async function choose(next: File | null) {
    action.clear();
    setLocalError(null);
    setFile(null);
    if (next === null) return;
    setPreparing(true);
    const prepared = await prepareImage(next);
    if (prepared === null) setLocalError(provider("errors.imageUnreadable", { name: next.name }));
    setFile(prepared);
    setPreparing(false);
  }

  function reset() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function upload() {
    if (file === null) return;
    const saved = await action.run("save", async () => {
      const uploadUrl = await generateUploadUrl({ target });
      const response = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!response.ok) throw new Error("upload failed");
      const { storageId } = (await response.json()) as { storageId: string };
      await setProfileImage({ target, storageId: storageId as Id<"_storage"> });
    });
    if (saved) reset();
  }

  return (
    <DashboardSection description={t(isCompany ? "logoDescription" : "photoDescription")} title={title}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-4">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview, never optimized
            <img
              alt={t("previewAlt")}
              className={`size-28 rounded-[1.5rem] border border-[#142d3214] bg-white ${isCompany ? "object-contain p-1.5" : "object-cover"}`}
              data-testid="profile-image-preview"
              src={preview}
            />
          ) : (
            <ProviderMonogram
              image={data.image}
              name={data.displayName}
              seed={data.slug}
              shape={isCompany ? "organization" : "person"}
              size="xl"
            />
          )}
          <div className="grid min-w-0 gap-1 text-sm text-[#567176]">
            <p>{t("requirements")}</p>
            <p>{t("verificationNote")}</p>
          </div>
        </div>

        <div className="grid gap-3">
          <label className="sr-only" htmlFor={inputId}>{t(data.image ? "replace" : "choose")}</label>
          <input
            accept="image/*"
            className="sr-only"
            data-testid="profile-image-input"
            id={inputId}
            disabled={preparing}
            onChange={(event) => void choose(event.target.files?.[0] ?? null)}
            ref={inputRef}
            type="file"
          />
          {localError ? (
            <p className="rounded-lg bg-[#fff1f1] px-3 py-2.5 text-sm font-medium text-[#872e2e]" role="alert">{localError}</p>
          ) : null}
          <SettingsFeedback feedback={action.feedback} />
          <div className="flex flex-wrap gap-2">
            <button
              className={secondaryButtonClassName}
              disabled={action.busy || preparing}
              onClick={() => inputRef.current?.click()}
              type="button"
            >
              <ImageUp aria-hidden="true" size={16} />
              {t(data.image ? "replace" : "choose")}
            </button>
            {file ? (
              <>
                <SettingsActionButton action="save" onClick={upload} pending={action.busy}>
                  {t("upload")}
                </SettingsActionButton>
                <button className={secondaryButtonClassName} disabled={action.busy} onClick={reset} type="button">
                  {provider("settings.discard")}
                </button>
              </>
            ) : null}
            {data.image && file === null ? (
              <SettingsRemoveButton
                disabled={action.busy}
                name={title}
                onRemove={() => removeProfileImage({ target })}
                onRemoved={action.removed}
              />
            ) : null}
          </div>
        </div>
      </div>
    </DashboardSection>
  );
}

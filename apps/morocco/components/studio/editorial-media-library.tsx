"use client";

import { ImageIcon, UploadCloud, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { SelectField } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import {
  EDITORIAL_MEDIA,
  type EditorialMediaFixture,
} from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  EditorialIconButton,
  EditorialPanel,
  EditorialSearchField,
  EditorialStatCard,
  editorialCardSurface,
  editorialFieldClassName,
  editorialPrimaryButton,
  editorialSecondaryButton,
} from "./editorial-ui";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extension(filename: string) {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1).toUpperCase();
}

function missingLocales(media: EditorialMediaFixture) {
  return (["fr", "ar", "en"] as const).filter(
    (code) => !media.alt[code] || media.alt[code]?.trim().length === 0,
  );
}

export function EditorialMediaLibrary() {
  const uiLocale = useLocale();
  const t = useTranslations("studio");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | "image/jpeg" | "image/png" | "image/webp">("all");
  const [metadata, setMetadata] = useState<"all" | "complete" | "incomplete">("all");
  const [usage, setUsage] = useState<"all" | "used" | "unused">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return EDITORIAL_MEDIA.filter((media) => {
      if (type !== "all" && media.mimeType !== type) return false;
      if (metadata === "complete" && missingLocales(media).length > 0) return false;
      if (metadata === "incomplete" && missingLocales(media).length === 0) return false;
      if (usage === "used" && media.usage.length === 0) return false;
      if (usage === "unused" && media.usage.length > 0) return false;
      if (query && !media.filename.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [search, type, metadata, usage]);

  const selected = EDITORIAL_MEDIA.find((media) => media.id === selectedId) ?? null;

  const totalCount = EDITORIAL_MEDIA.length;
  const incompleteCount = EDITORIAL_MEDIA.filter((m) => missingLocales(m).length > 0).length;
  const usedCount = EDITORIAL_MEDIA.filter((m) => m.usage.length > 0).length;

  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.media") },
        ]}
      />
      <EditorialHeader
        title={t("media.title")}
        description={t("media.description")}
        actions={
          <button className={editorialPrimaryButton} onClick={() => setShowUpload((v) => !v)} type="button">
            <UploadCloud aria-hidden="true" size={15} />
            {t("media.upload")}
          </button>
        }
      />

      {showUpload ? (
        <EditorialPanel
          action={
            <EditorialIconButton label={t("media.uploadClose")} onClick={() => setShowUpload(false)}>
              <X aria-hidden="true" />
            </EditorialIconButton>
          }
          title={t("media.uploadTitle")}
        >
          <div className="grid place-items-center gap-2 rounded-xl border-2 border-dashed border-[#c3d3cf] bg-white px-4 py-8 text-center">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-[#e8f2ef] text-[#087f78]">
              <UploadCloud size={20} />
            </span>
            <p className="text-[0.86rem] font-[680] text-[#1b3034]">{t("media.dropzoneTitle")}</p>
            <p className="max-w-sm text-[0.76rem] text-[#526b6f]">{t("media.dropzoneHint")}</p>
            <button className={cn(editorialSecondaryButton, "mt-1")} type="button">{t("media.browse")}</button>
          </div>
          <p className="mt-2 text-[0.72rem] text-[#526b6f]">{t("media.uploadBackendGap")}</p>
        </EditorialPanel>
      ) : null}

      <div className="grid grid-cols-2 gap-3 min-[860px]:grid-cols-3">
        <EditorialStatCard icon={ImageIcon} label={t("media.stats.total")} value={String(totalCount)} />
        <EditorialStatCard icon={ImageIcon} label={t("media.stats.incomplete")} value={String(incompleteCount)} />
        <EditorialStatCard icon={ImageIcon} label={t("media.stats.used")} value={String(usedCount)} />
      </div>

      <section aria-label={t("media.filters.label")} className="grid gap-2.5 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(3,minmax(8rem,1fr))]">
        <EditorialSearchField label={t("media.filters.search")} name="q" onChange={setSearch} placeholder={t("media.filters.searchPlaceholder")} defaultValue={search} />
        <SelectField
            dir={uiLocale === "ar" ? "rtl" : "ltr"}
          aria-label={t("media.filters.type")}
          className={editorialFieldClassName}
          onValueChange={(value) => setType(value as typeof type)}
          options={[
            { value: "all", label: t("media.filters.allTypes") },
            { value: "image/jpeg", label: "JPEG" },
            { value: "image/png", label: "PNG" },
            { value: "image/webp", label: "WebP" },
          ]}
          value={type}
        />
        <SelectField
            dir={uiLocale === "ar" ? "rtl" : "ltr"}
          aria-label={t("media.filters.metadata")}
          className={editorialFieldClassName}
          onValueChange={(value) => setMetadata(value as typeof metadata)}
          options={[
            { value: "all", label: t("media.filters.allMetadata") },
            { value: "complete", label: t("media.filters.complete") },
            { value: "incomplete", label: t("media.filters.incomplete") },
          ]}
          value={metadata}
        />
        <SelectField
            dir={uiLocale === "ar" ? "rtl" : "ltr"}
          aria-label={t("media.filters.usage")}
          className={editorialFieldClassName}
          onValueChange={(value) => setUsage(value as typeof usage)}
          options={[
            { value: "all", label: t("media.filters.allUsage") },
            { value: "used", label: t("media.filters.used") },
            { value: "unused", label: t("media.filters.unused") },
          ]}
          value={usage}
        />
      </section>

      <div className={cn("grid gap-4", selected && "min-[1080px]:grid-cols-[minmax(0,1fr)_23rem]")}>
        <div>
          {filtered.length === 0 ? (
            <p className={cn(editorialCardSurface, "px-4 py-10 text-center text-[0.85rem] text-[#526b6f]")}>
              {t("media.empty")}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filtered.map((media) => {
                const missing = missingLocales(media);
                const isActive = media.id === selectedId;
                return (
                  <li key={media.id}>
                    <button
                      aria-pressed={isActive}
                      className={cn(
                        editorialCardSurface,
                        "w-full overflow-hidden text-start transition-shadow focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875]",
                        isActive && "ring-2 ring-[#087f78]",
                      )}
                      onClick={() => setSelectedId(media.id)}
                      type="button"
                    >
                      <span className="grid aspect-[4/3] place-items-center bg-[#e9efed] text-[#526b6f]">
                        <span className="flex flex-col items-center gap-1">
                          <ImageIcon aria-hidden="true" size={22} />
                          <span className="text-[0.62rem] font-[760] tracking-[0.06em]" translate="no">{extension(media.filename)}</span>
                        </span>
                      </span>
                      <span className="block p-2.5">
                        <span className="block truncate text-[0.76rem] font-[680] text-[#1b3034]" dir="ltr" translate="no">{media.filename}</span>
                        <span className="mt-0.5 block text-[0.66rem] text-[#526b6f]" dir="ltr">
                          {media.width}×{media.height} · {formatBytes(media.sizeBytes)}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          <EditorialChip tone={missing.length === 0 ? "green" : "amber"}>
                            {missing.length === 0 ? t("media.metaComplete") : t("media.metaMissing", { count: missing.length })}
                          </EditorialChip>
                          <EditorialChip tone="slate">{t("media.usageCount", { count: media.usage.length })}</EditorialChip>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {selected ? (
          <MediaDetail key={selected.id} media={selected} onClose={() => setSelectedId(null)} />
        ) : null}
      </div>
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}

function MediaDetail({
  media,
  onClose,
}: {
  media: EditorialMediaFixture;
  onClose: () => void;
}) {
  const t = useTranslations("studio");
  const [alt, setAlt] = useState(media.alt);
  const [caption, setCaption] = useState(media.caption);

  return (
    <aside className={cn(editorialCardSurface, "h-max content-start p-4")}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 truncate text-[0.9rem] font-[720] text-[#1b3034]" dir="ltr" translate="no">{media.filename}</h2>
        <EditorialIconButton label={t("media.detail.close")} onClick={onClose}>
          <X aria-hidden="true" />
        </EditorialIconButton>
      </div>

      <div className="mt-3 grid aspect-[16/9] place-items-center rounded-xl bg-[#e9efed] text-[#526b6f]">
        <ImageIcon aria-hidden="true" size={26} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-[0.72rem]" dir="ltr">
        <div><dt className="text-[#526b6f]">{t("media.detail.type")}</dt><dd className="font-[640] text-[#29464b]">{media.mimeType}</dd></div>
        <div><dt className="text-[#526b6f]">{t("media.detail.size")}</dt><dd className="font-[640] text-[#29464b]">{formatBytes(media.sizeBytes)}</dd></div>
        <div><dt className="text-[#526b6f]">{t("media.detail.dimensions")}</dt><dd className="font-[640] text-[#29464b]">{media.width}×{media.height}</dd></div>
        <div><dt className="text-[#526b6f]">{t("media.detail.usageCount")}</dt><dd className="font-[640] text-[#29464b]">{media.usage.length}</dd></div>
      </dl>

      <div className="mt-4 grid gap-3">
        <p className="text-[0.72rem] font-[760] tracking-[0.05em] text-[#526b6f] uppercase">{t("media.detail.metadata")}</p>
        {(["fr", "ar", "en"] as const).map((code) => (
          <div className="grid gap-1.5 rounded-xl bg-white p-2.5 ring-1 ring-inset ring-[#142d3214]" key={code}>
            <span className="text-[0.68rem] font-[780] tracking-[0.05em] text-[#3f5957] uppercase" dir="ltr" translate="no">{code}</span>
            <label className="grid gap-1">
              <span className="text-[0.68rem] font-[640] text-[#526b6f]">{t("media.detail.alt")}</span>
              <input
                className={cn(editorialFieldClassName, "min-h-8 rounded-lg")}
                dir={code === "ar" ? "rtl" : "ltr"}
                onChange={(e) => setAlt((current) => ({ ...current, [code]: e.target.value }))}
                value={alt[code] ?? ""}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-[0.68rem] font-[640] text-[#526b6f]">{t("media.detail.caption")}</span>
              <input
                className={cn(editorialFieldClassName, "min-h-8 rounded-lg")}
                dir={code === "ar" ? "rtl" : "ltr"}
                onChange={(e) => setCaption((current) => ({ ...current, [code]: e.target.value }))}
                value={caption[code] ?? ""}
              />
            </label>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-2">
        <p className="text-[0.72rem] font-[760] tracking-[0.05em] text-[#526b6f] uppercase">{t("media.detail.attribution")}</p>
        <div className="grid grid-cols-2 gap-2 text-[0.74rem]">
          <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-inset ring-[#142d3214]">
            <dt className="text-[0.66rem] text-[#526b6f]">{t("media.detail.credit")}</dt>
            <dd className="font-[640] text-[#29464b]">{media.credit ?? t("media.detail.none")}</dd>
          </div>
          <div className="min-w-0 rounded-xl bg-white px-3 py-2 ring-1 ring-inset ring-[#142d3214]">
            <dt className="text-[0.66rem] text-[#526b6f]">{t("media.detail.source")}</dt>
            <dd className="truncate font-[640] text-[#29464b]" dir="ltr">{media.source ?? t("media.detail.none")}</dd>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2">
        <p className="text-[0.72rem] font-[760] tracking-[0.05em] text-[#526b6f] uppercase">{t("media.detail.usage")}</p>
        {media.usage.length === 0 ? (
          <p className="rounded-xl bg-white px-3 py-3 text-center text-[0.76rem] text-[#526b6f] ring-1 ring-inset ring-[#142d3214]">
            {t("media.detail.notUsed")}
          </p>
        ) : (
          <ul className="grid gap-1.5">
            {media.usage.map((slug) => (
              <li className="truncate rounded-xl bg-white px-3 py-2 font-mono text-[0.72rem] text-[#29464b] ring-1 ring-inset ring-[#142d3214]" dir="ltr" key={slug} translate="no">
                {slug}
              </li>
            ))}
          </ul>
        )}
        {media.usage.length > 0 ? (
          <p className="text-[0.68rem] text-[#526b6f]">{t("media.detail.deleteBlocked")}</p>
        ) : null}
      </div>
    </aside>
  );
}

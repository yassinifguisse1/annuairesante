"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, Pencil, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { ProductCard, type ProductCardData } from "@/components/company/product-card";
import { catalogLabel } from "@/components/workspace/catalog-label";
import type { CompanyWorkspace } from "@/components/workspace/company-settings-tables";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import {
  SettingsActionButton,
  SettingsFeedback,
  SettingsRemoveButton,
  SettingsSelect,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { EquipmentDetails } from "@/convex/companies/equipmentValidators";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/locales";
import { prepareImage } from "@/lib/prepare-image";
import { pathnames } from "@/routing/pathnames";

type Equipment = CompanyWorkspace["equipment"][number];

const OFFERS = ["offersSale", "offersRental"] as const;
const EXTRA_SERVICES = ["offersDelivery", "offersInstallation", "offersMaintenance"] as const;
const CAPABILITIES = [...OFFERS, ...EXTRA_SERVICES] as const;
type Capabilities = Record<(typeof CAPABILITIES)[number], boolean>;

const RENTAL_PERIODS = ["day", "week", "month"] as const;
type RentalPeriod = (typeof RENTAL_PERIODS)[number];

const DESCRIPTION_KEYS = {
  fr: "descriptionFr",
  ar: "descriptionAr",
  en: "descriptionEn",
} as const satisfies Record<AppLocale, keyof EquipmentDetails>;

/** Same limit as the server. */
const MAXIMUM_PHOTOS = 8;

/** Value of the choice for equipment missing from the catalogue; never an Equipment Type ID. */
const NOT_LISTED = "not-listed";

const labelClassName = "text-sm font-semibold text-[#29464b]";
const hintClassName = "text-xs leading-5 text-[#50676b]";
const photoButtonClassName =
  "grid size-9 cursor-pointer place-items-center rounded-full bg-white text-[#29464b] shadow-[0_0_0_1px_rgba(20,45,50,0.16)] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-40";

/** A saved Company Equipment entry as its public card shows it. */
export function equipmentCardData(entry: Equipment, locale: AppLocale): ProductCardData {
  const typeName = entry.equipmentTypeId ? catalogLabel(entry, locale) : null;
  return {
    typeName,
    productSlug: entry.productSlug,
    name: entry.details.name ?? typeName,
    brand: entry.details.brand ?? null,
    image: entry.image,
    offersSale: entry.offersSale,
    offersRental: entry.offersRental,
    offersDelivery: entry.offersDelivery,
    offersInstallation: entry.offersInstallation,
    offersMaintenance: entry.offersMaintenance,
    salePrice: entry.details.salePrice ?? null,
    rentalPrice: entry.details.rentalPrice ?? null,
    rentalPeriod: entry.details.rentalPeriod ?? null,
  };
}

export function CompanyProductsSettings({
  workspace,
  locale,
}: {
  workspace: CompanyWorkspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const remove = useMutation(api.companies.equipment.archiveCompanyEquipment);
  const action = useSettingsAction();
  const [editing, setEditing] = useState<{ entry: Equipment | null } | null>(null);
  const { managed } = workspace;
  const published = managed.profileStatus === "published";

  if (editing) {
    return (
      <ProductEditor
        action={action}
        companyId={managed._id}
        entry={editing.entry}
        locale={locale}
        onClose={() => setEditing(null)}
      />
    );
  }

  function open(entry: Equipment | null) {
    action.clear();
    setEditing({ entry });
  }

  return (
    <DashboardSection description={t("equipmentSettings.description")} title={t("nav.equipment")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {published ? (
          <span />
        ) : (
          <p className="text-sm text-[#50676b]">{t("equipmentSettings.notPublished")}</p>
        )}
        <button className={primaryButtonClassName} onClick={() => open(null)} type="button">
          <Plus aria-hidden="true" size={16} />
          {t("addEquipment")}
        </button>
      </div>
      <SettingsFeedback feedback={action.feedback} />
      {workspace.equipment.length === 0 ? (
        <p className="rounded-2xl bg-[#f5f9f7] px-4 py-10 text-center text-sm text-[#50676b]">
          {t("emptyEquipment")}
        </p>
      ) : (
        <ul
          aria-label={t("nav.equipment")}
          className="grid gap-4 min-[560px]:grid-cols-2 min-[1280px]:grid-cols-3"
        >
          {workspace.equipment.map((entry) => {
            const product = equipmentCardData(entry, locale);
            const name = product.name ?? "";
            return (
              <li className="min-w-0" key={entry.equipmentId}>
                <ProductCard
                  footer={
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        aria-label={t("equipmentSettings.editNamed", { name })}
                        className={secondaryButtonClassName}
                        onClick={() => open(entry)}
                        type="button"
                      >
                        <Pencil aria-hidden="true" size={14} />
                        {t("equipmentSettings.edit")}
                      </button>
                      {published ? (
                        <Link
                          aria-label={t("equipmentSettings.viewPublicNamed", { name })}
                          className={secondaryButtonClassName}
                          href={pathnames.companyProduct(managed.slug, entry.productSlug)}
                        >
                          <ExternalLink aria-hidden="true" size={14} />
                          {t("equipmentSettings.viewPublic")}
                        </Link>
                      ) : null}
                      <SettingsRemoveButton
                        disabled={action.busy}
                        name={name}
                        onRemove={() =>
                          remove({ companyId: managed._id, equipmentId: entry.equipmentId })
                        }
                        onRemoved={action.removed}
                      />
                    </div>
                  }
                  product={product}
                />
              </li>
            );
          })}
        </ul>
      )}
    </DashboardSection>
  );
}

type Photo = {
  key: string;
  url: string;
  /** Set once the photo is stored. */
  imageId?: Id<"companyEquipmentImages">;
  file?: File;
};

function ProductEditor({
  companyId,
  entry,
  locale,
  action,
  onClose,
}: {
  companyId: Id<"companies">;
  entry: Equipment | null;
  locale: AppLocale;
  action: ReturnType<typeof useSettingsAction>;
  onClose: () => void;
}) {
  const t = useTranslations("provider");
  const copy = useTranslations("provider.equipmentSettings");
  const product = useTranslations("companyProfile.product");
  const create = useMutation(api.companies.equipment.createCompanyEquipment);
  const update = useMutation(api.companies.equipment.updateCompanyEquipment);
  const generateUploadUrl = useMutation(
    api.companies.equipmentImages.generateEquipmentImageUploadUrl,
  );
  const addImage = useAction(api.companies.equipmentImages.addCompanyEquipmentImage);
  const arrangeImages = useMutation(api.companies.equipmentImages.arrangeCompanyEquipmentImages);
  const categories = useQuery(api.taxonomies.queries.listActiveEquipmentCategories, {});
  const types = useQuery(api.taxonomies.queries.listActiveEquipmentTypes, {});
  const savedImages = useQuery(
    api.companies.equipmentImages.listCompanyEquipmentImages,
    entry ? { equipmentId: entry.equipmentId } : "skip",
  );

  // Kept across attempts: when a photo fails after the product was created,
  // saving again updates that product instead of adding a second one.
  const stored = useRef(
    entry ? { equipmentId: entry.equipmentId, updatedAt: entry.updatedAt } : null,
  );
  const [typeId, setTypeId] = useState<Id<"equipmentTypes"> | typeof NOT_LISTED | "">(
    entry ? (entry.equipmentTypeId ?? NOT_LISTED) : "",
  );
  // Nothing is ticked for a new item, so an offer is never published by accident.
  const [capabilities, setCapabilities] = useState<Capabilities>(() => ({
    offersSale: entry?.offersSale ?? false,
    offersRental: entry?.offersRental ?? false,
    offersDelivery: entry?.offersDelivery ?? false,
    offersInstallation: entry?.offersInstallation ?? false,
    offersMaintenance: entry?.offersMaintenance ?? false,
  }));
  const [text, setText] = useState(() => ({
    name: entry?.details.name ?? "",
    brand: entry?.details.brand ?? "",
    descriptionFr: entry?.details.descriptionFr ?? "",
    descriptionAr: entry?.details.descriptionAr ?? "",
    descriptionEn: entry?.details.descriptionEn ?? "",
    salePrice: entry?.details.salePrice?.toString() ?? "",
    rentalPrice: entry?.details.rentalPrice?.toString() ?? "",
  }));
  const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>(
    entry?.details.rentalPeriod ?? "month",
  );
  const [photoDraft, setPhotoDraft] = useState<Photo[] | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const previewUrls = useRef<string[]>([]);
  const id = useId();

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);

  const photosLoading = entry !== null && savedImages === undefined;
  const photos: Photo[] =
    photoDraft ??
    (savedImages ?? []).map(({ imageId, url }) => ({ key: imageId, url, imageId }));

  const loading = categories === undefined || types === undefined;
  const groups = (categories ?? [])
    .map((category) => ({
      category,
      types: (types ?? []).filter((type) => type.equipmentCategoryId === category._id),
    }))
    .filter((group) => group.types.length > 0);
  const listed = groups.some((group) => group.types.some(({ _id }) => _id === typeId));
  // The saved type stays selectable even if its category was since disabled.
  const keepsSaved = entry !== null && typeId === entry.equipmentTypeId;
  const notListed = typeId === NOT_LISTED;
  const selectedType = !notListed && typeId && (listed || keepsSaved) ? typeId : undefined;
  const missingName = notListed && text.name.trim() === "";
  const hasCapability = CAPABILITIES.some((key) => capabilities[key]);
  const ready = (notListed || Boolean(selectedType)) && !missingName && hasCapability;

  async function choosePhotos(files: File[]) {
    setPhotoError(null);
    action.clear();
    if (photos.length + files.length > MAXIMUM_PHOTOS) {
      return setPhotoError(copy("tooManyPhotos", { max: MAXIMUM_PHOTOS }));
    }
    setPreparingPhotos(true);
    const added: Photo[] = [];
    // One at a time: phones run out of memory when several large photos open together.
    for (const original of files) {
      const file = await prepareImage(original);
      if (file === null) {
        setPhotoError(t("errors.imageUnreadable", { name: original.name }));
        continue;
      }
      const url = URL.createObjectURL(file);
      previewUrls.current.push(url);
      added.push({ key: url, url, file });
    }
    // Photos may have been moved or removed meanwhile.
    if (added.length > 0) setPhotoDraft((current) => [...(current ?? photos), ...added]);
    setPreparingPhotos(false);
  }

  function changePhotos(next: Photo[]) {
    setPhotoError(null);
    action.clear();
    setPhotoDraft(next);
  }

  function movePhoto(from: number, to: number) {
    const next = [...photos];
    const [photo] = next.splice(from, 1);
    if (photo) next.splice(to, 0, photo);
    changePhotos(next);
  }

  async function savePhotos(equipmentId: Id<"companyEquipment">, draft: Photo[]) {
    let current = draft;
    const storedIds = () => current.flatMap(({ imageId }) => (imageId ? [imageId] : []));
    // Removed photos go first, so that the new ones fit under the limit.
    await arrangeImages({ equipmentId, imageIds: storedIds() });
    for (const photo of draft) {
      if (photo.imageId || !photo.file) continue;
      const response = await fetch(await generateUploadUrl({ equipmentId }), {
        method: "POST",
        headers: { "Content-Type": photo.file.type },
        body: photo.file,
      });
      if (!response.ok) throw new Error("upload failed");
      const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
      const imageId = await addImage({ equipmentId, storageId });
      current = current.map((item) => (item.key === photo.key ? { ...item, imageId } : item));
      setPhotoDraft(current);
    }
    await arrangeImages({ equipmentId, imageIds: storedIds() });
  }

  async function save() {
    if (!ready || action.busy) return;
    const price = (value: string) => (value.trim() === "" ? undefined : Number(value));
    const salePrice = capabilities.offersSale ? price(text.salePrice) : undefined;
    const rentalPrice = capabilities.offersRental ? price(text.rentalPrice) : undefined;
    const fields = {
      companyId,
      ...(selectedType ? { equipmentTypeId: selectedType } : {}),
      capabilities,
      details: {
        name: text.name,
        brand: text.brand,
        descriptionFr: text.descriptionFr,
        descriptionAr: text.descriptionAr,
        descriptionEn: text.descriptionEn,
        ...(salePrice === undefined ? {} : { salePrice }),
        ...(rentalPrice === undefined ? {} : { rentalPrice, rentalPeriod }),
      },
    };
    const saved = await action.run(entry ? "save" : "add", async () => {
      stored.current = stored.current
        ? await update({
            ...fields,
            equipmentId: stored.current.equipmentId,
            expectedUpdatedAt: stored.current.updatedAt,
          })
        : await create(fields);
      if (photoDraft) await savePhotos(stored.current.equipmentId, photoDraft);
    });
    if (saved) onClose();
  }

  const checkbox = (key: (typeof CAPABILITIES)[number]) => (
    <input
      checked={capabilities[key]}
      className="size-4 shrink-0 accent-[#087f78]"
      onChange={(event) => setCapabilities({ ...capabilities, [key]: event.target.checked })}
      type="checkbox"
    />
  );
  const priceInput = (key: "salePrice" | "rentalPrice") => (
    <label className="grid min-w-0 gap-1.5">
      <span className={labelClassName}>{copy(key)}</span>
      <input
        className={fieldClassName}
        dir="ltr"
        inputMode="decimal"
        max="10000000"
        min="0.01"
        onChange={(event) => setText({ ...text, [key]: event.target.value })}
        step="0.01"
        type="number"
        value={text[key]}
      />
    </label>
  );

  return (
    <DashboardSection title={copy(entry ? "editTitle" : "newTitle")}>
      <div className="scroll-mt-44 outline-none" ref={heading} tabIndex={-1}>
        <form
          aria-busy={action.busy}
          aria-label={copy(entry ? "editTitle" : "newTitle")}
          className="grid gap-6"
          onChange={action.clear}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset className="grid min-w-0 gap-6" disabled={action.busy}>
            <section aria-labelledby={`${id}-photos`} className="grid min-w-0 gap-3">
              <div>
                <h3 className={labelClassName} id={`${id}-photos`}>
                  {copy("photos")}
                </h3>
                <p className={hintClassName}>{copy("photosHint", { max: MAXIMUM_PHOTOS })}</p>
              </div>
              {photosLoading ? (
                <p className={hintClassName} role="status">
                  {copy("loadingPhotos")}
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[1100px]:grid-cols-4">
                  {photos.map((photo, index) => {
                    const number = index + 1;
                    return (
                      <li
                        className="min-w-0 overflow-hidden rounded-2xl border border-[#dce6e3] bg-[#f5f9f7]"
                        data-testid="product-photo"
                        key={photo.key}
                      >
                        <div className="relative aspect-[4/3]">
                          {/* eslint-disable-next-line @next/next/no-img-element -- local blob previews cannot be optimized */}
                          <img
                            alt={copy("photoAlt", { number })}
                            className="size-full object-contain"
                            src={photo.url}
                          />
                          {index === 0 ? (
                            <span className="absolute start-2 top-2 rounded-full bg-[#087f78] px-2.5 py-1 text-xs font-bold text-white">
                              {copy("mainPhoto")}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex justify-between gap-1 p-2">
                          <button
                            aria-label={copy("moveEarlier", { number })}
                            className={photoButtonClassName}
                            disabled={index === 0}
                            onClick={() => movePhoto(index, index - 1)}
                            type="button"
                          >
                            <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={15} />
                          </button>
                          <button
                            aria-label={copy("moveLater", { number })}
                            className={photoButtonClassName}
                            disabled={index === photos.length - 1}
                            onClick={() => movePhoto(index, index + 1)}
                            type="button"
                          >
                            <ArrowRight aria-hidden="true" className="rtl:-scale-x-100" size={15} />
                          </button>
                          <button
                            aria-label={copy("removePhoto", { number })}
                            className={photoButtonClassName}
                            onClick={() =>
                              changePhotos(photos.filter(({ key }) => key !== photo.key))
                            }
                            type="button"
                          >
                            <X aria-hidden="true" size={15} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                  {photos.length < MAXIMUM_PHOTOS ? (
                    <li className="min-w-0">
                      <button
                        className="grid size-full min-h-32 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-[#b9d3cd] bg-[#f8fbfa] p-4 text-center text-sm font-semibold text-[#09645f] hover:border-[#087f78] hover:bg-[#eefaf7] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                        disabled={preparingPhotos}
                        onClick={() => photoInput.current?.click()}
                        type="button"
                      >
                        <span className="grid justify-items-center gap-2">
                          <ImagePlus aria-hidden="true" size={24} strokeWidth={1.6} />
                          {copy(preparingPhotos ? "preparingPhotos" : "addPhotos")}
                        </span>
                      </button>
                    </li>
                  ) : null}
                </ul>
              )}
              <input
                accept="image/*"
                aria-label={copy("addPhotos")}
                className="hidden"
                data-testid="product-photo-input"
                multiple
                onChange={(event) => {
                  void choosePhotos([...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
                ref={photoInput}
                type="file"
              />
              {photoError ? (
                <p
                  className="rounded-lg bg-[#fff1f1] px-3 py-2.5 text-sm font-medium text-[#872e2e]"
                  role="alert"
                >
                  {photoError}
                </p>
              ) : null}
            </section>

            <div className="grid items-start gap-4 min-[760px]:grid-cols-2">
              <div className="grid min-w-0 gap-1.5">
                <SettingsSelect
                  aria-describedby={notListed ? `${id}-type-hint` : undefined}
                  disabled={action.busy}
                  label={t("equipmentType")}
                  loading={loading}
                  onChange={(event) => setTypeId(event.target.value as typeof typeId)}
                  placeholder={copy("choose")}
                  required
                  value={notListed ? NOT_LISTED : (selectedType ?? "")}
                >
                  <option value={NOT_LISTED}>{copy("notListed")}</option>
                  {entry && keepsSaved && !listed ? (
                    <option value={entry.equipmentTypeId}>{catalogLabel(entry, locale)}</option>
                  ) : null}
                  {groups.map(({ category, types: options }) => (
                    <optgroup key={category._id} label={catalogLabel(category, locale)}>
                      {options.map((type) => (
                        <option key={type._id} value={type._id}>
                          {catalogLabel(type, locale)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </SettingsSelect>
                {notListed ? (
                  <p className={hintClassName} id={`${id}-type-hint`}>
                    {copy("notListedHint")}
                  </p>
                ) : null}
              </div>
              <label className="grid min-w-0 gap-1.5">
                <span className={labelClassName}>{copy("brand")}</span>
                <input
                  className={fieldClassName}
                  dir="auto"
                  maxLength={80}
                  onChange={(event) => setText({ ...text, brand: event.target.value })}
                  value={text.brand}
                />
              </label>
              <div className="grid min-w-0 gap-1.5 min-[760px]:col-span-2">
                <label className={labelClassName} htmlFor={`${id}-name`}>
                  {copy("name")}
                </label>
                <input
                  aria-describedby={`${id}-name-hint`}
                  className={fieldClassName}
                  dir="auto"
                  id={`${id}-name`}
                  maxLength={120}
                  onChange={(event) => setText({ ...text, name: event.target.value })}
                  required={notListed}
                  value={text.name}
                />
                <p className={hintClassName} id={`${id}-name-hint`}>
                  {copy(notListed ? "nameRequiredHint" : "nameHint")}
                </p>
              </div>
            </div>

            <fieldset className="min-w-0">
              <legend className={`mb-1.5 ${labelClassName}`}>{copy("offerLegend")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {OFFERS.map((key) => (
                  <label
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[#dce6e3] bg-white px-3.5 py-2.5 text-sm text-[#29464b] transition-colors hover:border-[#087f7859] has-checked:border-[#087f78] has-checked:bg-[#eefaf7] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#087f78]"
                    key={key}
                  >
                    {checkbox(key)}
                    <span className="grid gap-0.5">
                      <span className="font-semibold">{t(`capability.${key}`)}</span>
                      <span className="text-xs text-[#50676b]">{copy(`help.${key}`)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {capabilities.offersSale || capabilities.offersRental ? (
              <fieldset className="min-w-0">
                <legend className={labelClassName}>{copy("priceLegend")}</legend>
                <p className={`mb-2 ${hintClassName}`}>{copy("priceHint")}</p>
                <div className="grid gap-3 sm:grid-cols-2 min-[1100px]:grid-cols-3">
                  {capabilities.offersSale ? priceInput("salePrice") : null}
                  {capabilities.offersRental ? (
                    <>
                      {priceInput("rentalPrice")}
                      <label className="grid min-w-0 gap-1.5">
                        <span className={labelClassName}>{copy("rentalPeriod")}</span>
                        <select
                          className={fieldClassName}
                          onChange={(event) =>
                            setRentalPeriod(event.target.value as RentalPeriod)
                          }
                          value={rentalPeriod}
                        >
                          {RENTAL_PERIODS.map((period) => (
                            <option key={period} value={period}>
                              {product(`period.${period}`)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  ) : null}
                </div>
              </fieldset>
            ) : null}

            <fieldset className="min-w-0">
              <legend className={`mb-1 ${labelClassName}`}>{copy("extraLegend")}</legend>
              <div className="flex flex-wrap gap-x-4">
                {EXTRA_SERVICES.map((key) => (
                  <label
                    className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-[#29464b]"
                    key={key}
                  >
                    {checkbox(key)}
                    {t(`capability.${key}`)}
                  </label>
                ))}
              </div>
            </fieldset>

            <section aria-labelledby={`${id}-description`} className="grid min-w-0 gap-2">
              <div>
                <h3 className={labelClassName} id={`${id}-description`}>
                  {copy("productDescription")}
                </h3>
                <p className={hintClassName}>{copy("descriptionHint")}</p>
              </div>
              <LocalizedFieldsTabs>
                {(language) => {
                  const key = DESCRIPTION_KEYS[language];
                  return (
                    <textarea
                      aria-labelledby={`${id}-description`}
                      className={`${fieldClassName} min-h-36 py-3`}
                      dir={language === "ar" ? "rtl" : "ltr"}
                      maxLength={4000}
                      onChange={(event) => setText({ ...text, [key]: event.target.value })}
                      value={text[key]}
                    />
                  );
                }}
              </LocalizedFieldsTabs>
            </section>
          </fieldset>

          {missingName || (typeId && !hasCapability) ? (
            <p className="text-sm text-[#50676b]" role="status">
              {t(missingName ? "errors.equipmentNameRequired" : "errors.equipmentCapability")}
            </p>
          ) : null}
          <SettingsFeedback feedback={action.feedback} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-[#dce6e3] pt-4">
            <button
              className={secondaryButtonClassName}
              disabled={action.busy}
              onClick={() => {
                action.clear();
                onClose();
              }}
              type="button"
            >
              {t("settings.cancel")}
            </button>
            <SettingsActionButton
              action={entry ? "save" : "add"}
              disabled={!ready || photosLoading || preparingPhotos}
              pending={action.busy}
              type="submit"
            >
              {t(entry ? "save" : "addEquipment")}
            </SettingsActionButton>
          </div>
        </form>
      </div>
    </DashboardSection>
  );
}

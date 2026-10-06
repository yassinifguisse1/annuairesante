"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { SelectField } from "@/components/ui/select";
import { useStudioAccess } from "@/components/studio/studio-shell";
import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import {
  EDITORIAL_AUTHORS,
  EDITORIAL_CONTENTS,
  EDITORIAL_MEDIA,
  EDITORIAL_LOCALES,
  type EditorialBlock,
  type EditorialContentFixture,
  type EditorialLocale,
  type EditorialLocaleVersion,
  type EditorialRole,
  type EditorialWorkflowStatus,
} from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  EditorialIconButton,
  EditorialPanel,
  EditorialSegmented,
  editorialFieldClassName,
  editorialPrimaryButton,
  editorialSecondaryButton,
  visibilityTone,
} from "./editorial-ui";

const WORKFLOW: EditorialWorkflowStatus[] = ["draft", "in_review", "published", "archived"];
const BLOCK_TYPES: EditorialBlock["type"][] = [
  "heading",
  "paragraph",
  "list",
  "callout",
  "quote",
  "table",
];

const textAreaClassName =
  "w-full rounded-xl bg-white px-3 py-2.5 text-[0.86rem] leading-6 text-[#1b3034] ring-1 ring-inset ring-[#142d321f] outline-none transition-[box-shadow] focus:ring-2 focus:ring-[#087f78]";

function emptyVersion(title = ""): EditorialLocaleVersion {
  return {
    status: "draft",
    visibility: "noindex",
    title,
    excerpt: "",
    introduction: "",
    seoTitle: "",
    seoDescription: "",
    ogTitle: "",
    ogDescription: "",
    ogImageMediaId: null,
    featuredImageMediaId: null,
    body: [],
    sources: [],
    updatedAt: Date.now(),
    publishedAt: null,
    submittedAt: null,
  };
}

function newBlock(type: EditorialBlock["type"]): EditorialBlock {
  switch (type) {
    case "heading":
      return { type: "heading", level: 2, id: `h-${Date.now()}`, text: "" };
    case "paragraph":
      return { type: "paragraph", text: "" };
    case "list":
      return { type: "list", style: "unordered", items: [""] };
    case "callout":
      return { type: "callout", title: "", text: "" };
    case "quote":
      return { type: "quote", text: "", attribution: "" };
    case "table":
      return { type: "table", caption: "", columns: ["", ""], rows: [["", ""]] };
  }
}

export function EditorialContentEditor({ slug, initialContentLocale }: {
  slug: string;
  initialContentLocale?: string | string[];
}) {
  const t = useTranslations("studio");
  const { canManage, canPublish } = useStudioAccess();
  const localeValue = useLocale();
  const uiLocale = isSupportedLocale(localeValue) ? localeValue : "fr";

  const fixture: EditorialContentFixture | undefined = EDITORIAL_CONTENTS.find(
    (content) => content.slug === slug,
  );
  const isNew = !fixture;

  const [drafts, setDrafts] = useState<Record<EditorialLocale, EditorialLocaleVersion | null>>(
    () =>
      fixture
        ? { fr: fixture.locales.fr, ar: fixture.locales.ar, en: fixture.locales.en }
        : { fr: emptyVersion(), ar: null, en: null },
  );
  const [activeLocale, setActiveLocale] = useState<EditorialLocale>(() =>
    // Review links select an existing version; malformed/repeated parameters or
    // absent versions retain the first available version as the safe default.
    EDITORIAL_LOCALES.find((code) => code === initialContentLocale && drafts[code]) ??
    EDITORIAL_LOCALES.find((code) => drafts[code]) ?? "fr",
  );
  const [role, setRole] = useState<EditorialRole>(fixture?.role ?? "standalone");
  const [featured, setFeatured] = useState<boolean>(fixture?.featured ?? false);
  const [author, setAuthor] = useState<string>(fixture?.authorSlug ?? EDITORIAL_AUTHORS[0]!.slug);
  const [reviewer, setReviewer] = useState<string>(fixture?.reviewerSlug ?? "");
  const [parentPillar, setParentPillar] = useState<string>(fixture?.primaryPillarSlug ?? "");
  const [notice, setNotice] = useState<string | null>(null);

  const activeDraft = drafts[activeLocale];
  const effectiveSlug = isNew ? t("editor.newSlug") : slug;
  const canonical = `/${activeLocale}${pathnames.guide(effectiveSlug)}`;

  const pillars = useMemo(
    () => EDITORIAL_CONTENTS.filter((content) => content.role === "pillar"),
    [],
  );

  function patchDraft(patch: Partial<EditorialLocaleVersion>) {
    setDrafts((current) => {
      const version = current[activeLocale];
      if (!version) return current;
      return { ...current, [activeLocale]: { ...version, ...patch } };
    });
  }

  function createLocaleVersion(code: EditorialLocale) {
    setDrafts((current) => ({ ...current, [code]: emptyVersion() }));
    setActiveLocale(code);
  }

  function patchBlock(index: number, block: EditorialBlock) {
    if (!activeDraft) return;
    const body = [...activeDraft.body];
    body[index] = block;
    patchDraft({ body });
  }
  function moveBlock(index: number, direction: -1 | 1) {
    if (!activeDraft) return;
    const target = index + direction;
    if (target < 0 || target >= activeDraft.body.length) return;
    const body = [...activeDraft.body];
    [body[index], body[target]] = [body[target]!, body[index]!];
    patchDraft({ body });
  }
  function duplicateBlock(index: number) {
    if (!activeDraft) return;
    const body = [...activeDraft.body];
    body.splice(index + 1, 0, structuredClone(body[index]!));
    patchDraft({ body });
  }
  function removeBlock(index: number) {
    if (!activeDraft) return;
    patchDraft({ body: activeDraft.body.filter((_, i) => i !== index) });
  }
  function addBlock(type: EditorialBlock["type"]) {
    if (!activeDraft) return;
    patchDraft({ body: [...activeDraft.body, newBlock(type)] });
  }

  const canvasDir = activeLocale === "ar" ? "rtl" : "ltr";

  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.content"), href: pathnames.studioContent },
          { label: isNew ? t("editor.newTitle") : t("editor.editTitle") },
        ]}
      />
      <EditorialHeader
        title={isNew ? t("editor.newTitle") : activeDraft?.title || slug}
        description={t("editor.description")}
        actions={
          <>
            {canManage ? (
              <button className={editorialSecondaryButton} onClick={() => setNotice(t("editor.notices.saved"))} type="button">
                {t("editor.actions.saveDraft")}
              </button>
            ) : null}
            <button className={editorialSecondaryButton} onClick={() => setNotice(t("editor.notices.preview"))} type="button">
              {t("editor.actions.preview")}
            </button>
            {canManage && activeDraft?.status !== "published" ? (
              <button className={canPublish ? editorialSecondaryButton : editorialPrimaryButton} onClick={() => setNotice(t("editor.notices.submitted"))} type="button">
                {t("editor.actions.submit")}
              </button>
            ) : null}
            {canPublish ? (
              <button className={editorialPrimaryButton} onClick={() => setNotice(t("editor.notices.published"))} type="button">
                {t("editor.actions.publish")}
              </button>
            ) : null}
            {!canManage && !canPublish ? (
              <span className="inline-flex min-h-9 items-center rounded-full bg-[#eef2f1] px-3 text-[0.76rem] font-[640] text-[#526b6f]">
                {t("editor.readOnly")}
              </span>
            ) : null}
          </>
        }
      />

      {/* Locale switcher */}
      <div className="flex flex-wrap items-center gap-2">
        {EDITORIAL_LOCALES.map((code) => {
          const version = drafts[code];
          const active = code === activeLocale;
          return (
            <button
              aria-current={active ? "true" : undefined}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-[0.78rem] font-[700] ring-1 ring-inset transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875]",
                active
                  ? "bg-white text-[#09645f] ring-[#087f7855]"
                  : "bg-[#eef2f1] text-[#526b6f] ring-transparent hover:bg-white",
              )}
              key={code}
              onClick={() => setActiveLocale(code)}
              type="button"
            >
              <span aria-hidden="true" className={cn("size-2 rounded-full", version ? "bg-[#2f9e6f]" : "border-[1.5px] border-[#9aaba8]")} />
              <span dir="ltr" translate="no">{code.toUpperCase()}</span>
              <span className="font-[560] text-[#526b6f]">
                {version ? t(`status.${version.status}`) : t("readiness.missing")}
              </span>
            </button>
          );
        })}
      </div>

      {notice ? (
        <p className="rounded-xl bg-[#eef7f3] px-3.5 py-2.5 text-[0.8rem] font-[640] text-[#0f6b54] ring-1 ring-inset ring-[#087f7826]" role="status">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-4 min-[1080px]:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Main canvas */}
        <div className="grid min-w-0 gap-4">
          {activeDraft ? (
            <>
              <EditorialPanel title={t("editor.canvas.title")}>
                <div className="grid gap-3" dir={canvasDir} lang={activeLocale}>
                  <label className="grid gap-1.5">
                    <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.fields.title")}</span>
                    <input className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => patchDraft({ title: e.target.value })} value={activeDraft.title} />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.fields.excerpt")}</span>
                    <textarea className={textAreaClassName} onChange={(e) => patchDraft({ excerpt: e.target.value })} rows={2} value={activeDraft.excerpt} />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.fields.introduction")}</span>
                    <textarea className={textAreaClassName} onChange={(e) => patchDraft({ introduction: e.target.value })} rows={3} value={activeDraft.introduction} />
                  </label>
                </div>
              </EditorialPanel>

              <EditorialPanel
                description={t("editor.blocks.hint")}
                title={t("editor.blocks.title")}
              >
                <div className="grid gap-3" dir={canvasDir} lang={activeLocale}>
                  {activeDraft.body.length === 0 ? (
                    <p className="rounded-xl bg-white px-3 py-6 text-center text-[0.82rem] text-[#526b6f] ring-1 ring-inset ring-[#142d3214]">
                      {t("editor.blocks.empty")}
                    </p>
                  ) : (
                    activeDraft.body.map((block, index) => (
                      <BlockEditor
                        block={block}
                        canMoveDown={index < activeDraft.body.length - 1}
                        canMoveUp={index > 0}
                        index={index}
                        key={index}
                        onChange={(next) => patchBlock(index, next)}
                        onDuplicate={() => duplicateBlock(index)}
                        onMoveDown={() => moveBlock(index, 1)}
                        onMoveUp={() => moveBlock(index, -1)}
                        onRemove={() => removeBlock(index)}
                      />
                    ))
                  )}
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#142d3212] pt-3" dir={uiLocale === "ar" ? "rtl" : "ltr"}>
                    <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.blocks.add")}</span>
                    {BLOCK_TYPES.map((type) => (
                      <button className={cn(editorialSecondaryButton, "min-h-8 px-2.5")} key={type} onClick={() => addBlock(type)} type="button">
                        <Plus aria-hidden="true" size={13} />
                        {t(`editor.blockTypes.${type}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </EditorialPanel>

              <SourcesEditor
                dir={canvasDir}
                locale={activeLocale}
                onChange={(sources) => patchDraft({ sources })}
                sources={activeDraft.sources}
              />
            </>
          ) : (
            <EditorialPanel title={t("editor.canvas.title")}>
              <div className="grid place-items-center gap-3 rounded-xl bg-white px-4 py-10 text-center ring-1 ring-inset ring-[#142d3214]">
                <p className="text-[0.9rem] font-[680] text-[#1b3034]">
                  {t("editor.missingLocale.title", { locale: activeLocale.toUpperCase() })}
                </p>
                <p className="max-w-sm text-[0.8rem] text-[#526b6f]">
                  {t("editor.missingLocale.description")}
                </p>
                <button className={editorialPrimaryButton} onClick={() => createLocaleVersion(activeLocale)} type="button">
                  {t("editor.missingLocale.create", { locale: activeLocale.toUpperCase() })}
                </button>
              </div>
            </EditorialPanel>
          )}
        </div>

        {/* Right rail */}
        <aside className="grid content-start gap-4">
          <EditorialPanel title={t("editor.rail.workflow")}>
            <EditorialSegmented
              ariaLabel={t("editor.rail.workflow")}
              onChange={(value) => patchDraft({ status: value })}
              options={WORKFLOW.map((status) => ({ value: status, label: t(`status.${status}`) }))}
              size="sm"
              value={activeDraft?.status ?? "draft"}
            />
          </EditorialPanel>

          <EditorialPanel title={t("editor.rail.classification")}>
            <div className="grid gap-3">
              <label className="grid gap-1.5">
                <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.rail.role")}</span>
                <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
                  className={cn(editorialFieldClassName, "rounded-xl")}
                  onValueChange={(value) => setRole(value as EditorialRole)}
                  options={(["pillar", "cluster", "standalone"] as const).map((r) => ({ value: r, label: t(`role.${r}`) }))}
                  value={role}
                />
              </label>
              {role === "cluster" ? (
                <label className="grid gap-1.5">
                  <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.rail.parentPillar")}</span>
                  <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
                    className={cn(editorialFieldClassName, "rounded-xl")}
                    onValueChange={setParentPillar}
                    options={[
                      { value: "", label: t("editor.rail.selectPillar") },
                      ...pillars.map((pillar) => ({
                        value: pillar.slug,
                        label: pillar.locales.fr?.title ?? pillar.slug,
                      })),
                    ]}
                    value={parentPillar}
                  />
                </label>
              ) : null}
              <label className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-inset ring-[#142d3214]">
                <span className="text-[0.78rem] font-[680] text-[#29464b]">{t("editor.rail.featured")}</span>
                <Switch checked={featured} label={t("editor.rail.featured")} onChange={setFeatured} />
              </label>
            </div>
          </EditorialPanel>

          {activeDraft ? (
            <SeoPanel
              locale={activeLocale}
              canonical={canonical}
              draft={activeDraft}
              onChange={patchDraft}
            />
          ) : null}

          {activeDraft ? <ReadinessPanel author={author} canonical={canonical} draft={activeDraft} hasDiscovery={Boolean(fixture?.discovery)} locale={activeLocale} /> : null}

          <EditorialPanel title={t("editor.rail.people")}>
            <div className="grid gap-3">
              <label className="grid gap-1.5">
                <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.rail.author")}</span>
                <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
                  className={cn(editorialFieldClassName, "rounded-xl")}
                  onValueChange={setAuthor}
                  options={EDITORIAL_AUTHORS.map((a) => ({ value: a.slug, label: a.displayName }))}
                  value={author}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.rail.reviewer")}</span>
                <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
                  className={cn(editorialFieldClassName, "rounded-xl")}
                  onValueChange={setReviewer}
                  options={[
                    { value: "", label: t("editor.rail.noReviewer") },
                    ...EDITORIAL_AUTHORS.map((a) => ({ value: a.slug, label: a.displayName })),
                  ]}
                  value={reviewer}
                />
              </label>
            </div>
          </EditorialPanel>

          <EditorialPanel title={t("editor.rail.relations")}>
            <div className="grid gap-2">
              {fixture?.primaryRelation ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-inset ring-[#142d3214]">
                  <span className="min-w-0">
                    <span className="block text-[0.66rem] font-[700] tracking-[0.05em] text-[#526b6f] uppercase">
                      {t(`entityType.${fixture.primaryRelation.targetType}` as never)}
                    </span>
                    <span className="block truncate text-[0.8rem] font-[640] text-[#29464b]">{fixture.primaryRelation.label}</span>
                  </span>
                  <EditorialChip tone="teal">{t("editor.rail.primary")}</EditorialChip>
                </div>
              ) : (
                <p className="rounded-xl bg-white px-3 py-3 text-center text-[0.76rem] text-[#526b6f] ring-1 ring-inset ring-[#142d3214]">
                  {t("editor.rail.noRelations")}
                </p>
              )}
              {fixture?.discovery ? (
                <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-inset ring-[#142d3214]">
                  <span className="block text-[0.66rem] font-[700] tracking-[0.05em] text-[#526b6f] uppercase">
                    {t("editor.rail.discovery")}
                  </span>
                  <span className="block truncate text-[0.8rem] font-[640] text-[#29464b]">{fixture.discovery.label}</span>
                </div>
              ) : null}
            </div>
          </EditorialPanel>
        </aside>
      </div>

      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875]",
        checked ? "bg-[#087f78]" : "bg-[#cdd8d5]",
      )}
      onClick={() => onChange(!checked)}
      role="switch"
      type="button"
    >
      <span className={cn("inline-block size-4 rounded-full bg-white transition-transform", checked ? "translate-x-[1.15rem] rtl:-translate-x-[1.15rem]" : "translate-x-1 rtl:-translate-x-1")} />
    </button>
  );
}

function BlockEditor({
  block,
  index,
  canMoveUp,
  canMoveDown,
  onChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onRemove,
}: {
  block: EditorialBlock;
  index: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onChange: (block: EditorialBlock) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("studio");
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-inset ring-[#142d3216]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <EditorialChip tone="slate">{t(`editor.blockTypes.${block.type}`)}</EditorialChip>
        <div className="flex items-center gap-1">
          <EditorialIconButton disabled={!canMoveUp} label={t("editor.blocks.moveUp")} onClick={onMoveUp}>
            <ArrowUp aria-hidden="true" />
          </EditorialIconButton>
          <EditorialIconButton disabled={!canMoveDown} label={t("editor.blocks.moveDown")} onClick={onMoveDown}>
            <ArrowDown aria-hidden="true" />
          </EditorialIconButton>
          <EditorialIconButton label={t("editor.blocks.duplicate")} onClick={onDuplicate}>
            <Copy aria-hidden="true" />
          </EditorialIconButton>
          <EditorialIconButton label={t("editor.blocks.remove")} onClick={onRemove} tone="danger">
            <Trash2 aria-hidden="true" />
          </EditorialIconButton>
        </div>
      </div>
      <BlockFields block={block} index={index} onChange={onChange} />
    </div>
  );
}

function BlockFields({
  block,
  index,
  onChange,
}: {
  block: EditorialBlock;
  index: number;
  onChange: (block: EditorialBlock) => void;
}) {
  const t = useTranslations("studio");
  const uiLocale = useLocale();
  const id = `block-${index}`;
  if (block.type === "heading") {
    return (
      <div className="grid gap-2 sm:grid-cols-[7rem_1fr]">
        <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
          aria-label={t("editor.blocks.headingLevel")}
          className={cn(editorialFieldClassName, "rounded-xl")}
          onValueChange={(value) => onChange({ ...block, level: Number(value) as 2 | 3 })}
          options={[
            { value: "2", label: "H2" },
            { value: "3", label: "H3" },
          ]}
          value={String(block.level)}
        />
        <input aria-label={t("editor.blockTypes.heading")} className={cn(editorialFieldClassName, "rounded-xl")} id={id} onChange={(e) => onChange({ ...block, text: e.target.value })} value={block.text} />
      </div>
    );
  }
  if (block.type === "paragraph") {
    return <textarea aria-label={t("editor.blockTypes.paragraph")} className={textAreaClassName} onChange={(e) => onChange({ ...block, text: e.target.value })} rows={3} value={block.text} />;
  }
  if (block.type === "list") {
    return (
      <div className="grid gap-2">
        <SelectField
                  dir={uiLocale === "ar" ? "rtl" : "ltr"}
          aria-label={t("editor.blocks.listStyle")}
          className={cn(editorialFieldClassName, "rounded-xl")}
          onValueChange={(value) => onChange({ ...block, style: value as "ordered" | "unordered" })}
          options={[
            { value: "unordered", label: t("editor.blocks.bulleted") },
            { value: "ordered", label: t("editor.blocks.numbered") },
          ]}
          value={block.style}
        />
        <textarea
          aria-label={t("editor.blocks.listItems")}
          className={textAreaClassName}
          onChange={(e) => onChange({ ...block, items: e.target.value.split("\n") })}
          rows={3}
          value={block.items.join("\n")}
        />
        <p className="text-[0.68rem] text-[#526b6f]">{t("editor.blocks.listHint")}</p>
      </div>
    );
  }
  if (block.type === "callout") {
    return (
      <div className="grid gap-2">
        <input aria-label={t("editor.blocks.calloutTitle")} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange({ ...block, title: e.target.value })} placeholder={t("editor.blocks.calloutTitle")} value={block.title} />
        <textarea aria-label={t("editor.blockTypes.callout")} className={textAreaClassName} onChange={(e) => onChange({ ...block, text: e.target.value })} rows={2} value={block.text} />
      </div>
    );
  }
  if (block.type === "quote") {
    return (
      <div className="grid gap-2">
        <textarea aria-label={t("editor.blockTypes.quote")} className={textAreaClassName} onChange={(e) => onChange({ ...block, text: e.target.value })} rows={2} value={block.text} />
        <input aria-label={t("editor.blocks.attribution")} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange({ ...block, attribution: e.target.value })} placeholder={t("editor.blocks.attribution")} value={block.attribution ?? ""} />
      </div>
    );
  }
  // table
  return (
    <div className="grid gap-2">
      <input aria-label={t("editor.blocks.tableCaption")} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange({ ...block, caption: e.target.value })} placeholder={t("editor.blocks.tableCaption")} value={block.caption} />
      <input aria-label={t("editor.blocks.tableColumns")} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange({ ...block, columns: e.target.value.split(",").map((c) => c.trim()) })} placeholder={t("editor.blocks.tableColumns")} value={block.columns.join(", ")} />
      <textarea
        aria-label={t("editor.blocks.tableRows")}
        className={textAreaClassName}
        onChange={(e) => onChange({ ...block, rows: e.target.value.split("\n").map((row) => row.split(",").map((c) => c.trim())) })}
        rows={3}
        value={block.rows.map((row) => row.join(", ")).join("\n")}
      />
      <p className="text-[0.68rem] text-[#526b6f]">{t("editor.blocks.tableHint")}</p>
    </div>
  );
}

function SourcesEditor({
  sources,
  onChange,
  locale,
  dir,
}: {
  sources: EditorialLocaleVersion["sources"];
  onChange: (sources: EditorialLocaleVersion["sources"]) => void;
  locale: EditorialLocale;
  dir: "ltr" | "rtl";
}) {
  const t = useTranslations("studio");
  return (
    <EditorialPanel
      action={
        <button
          className={cn(editorialSecondaryButton, "min-h-8 px-2.5")}
          onClick={() => onChange([...sources, { title: "", publisher: "", url: "" }])}
          type="button"
        >
          <Plus aria-hidden="true" size={13} />
          {t("editor.sources.add")}
        </button>
      }
      title={t("editor.sources.title")}
    >
      {sources.length === 0 ? (
        <p className="rounded-xl bg-white px-3 py-5 text-center text-[0.8rem] text-[#526b6f] ring-1 ring-inset ring-[#142d3214]">
          {t("editor.sources.empty")}
        </p>
      ) : (
        <ul className="grid gap-2" dir={dir} lang={locale}>
          {sources.map((source, index) => (
            <li className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-inset ring-[#142d3216] sm:grid-cols-[1fr_1fr_auto]" key={index}>
              <input aria-label={t("editor.sources.sourceTitle")} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange(sources.map((s, i) => (i === index ? { ...s, title: e.target.value } : s)))} placeholder={t("editor.sources.sourceTitle")} value={source.title} />
              <input aria-label={t("editor.sources.url")} className={cn(editorialFieldClassName, "rounded-xl")} dir="ltr" onChange={(e) => onChange(sources.map((s, i) => (i === index ? { ...s, url: e.target.value } : s)))} placeholder="https://" value={source.url} />
              <EditorialIconButton label={t("editor.sources.remove")} onClick={() => onChange(sources.filter((_, i) => i !== index))} tone="danger">
                <Minus aria-hidden="true" />
              </EditorialIconButton>
            </li>
          ))}
        </ul>
      )}
    </EditorialPanel>
  );
}

function SeoPanel({
  locale,
  draft,
  canonical,
  onChange,
}: {
  locale: EditorialLocale;
  draft: EditorialLocaleVersion;
  canonical: string;
  onChange: (patch: Partial<EditorialLocaleVersion>) => void;
}) {
  const t = useTranslations("studio");
  const contentDir = locale === "ar" ? "rtl" : "ltr";
  return (
    <EditorialPanel title={t("editor.seo.title")}>
      <div className="grid gap-3">
        <label className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.seoTitle")}</span>
          <input dir={contentDir} lang={locale} className={cn(editorialFieldClassName, "rounded-xl")} maxLength={70} onChange={(e) => onChange({ seoTitle: e.target.value })} value={draft.seoTitle} />
          <span className="text-[0.66rem] text-[#526b6f]">{t("editor.seo.chars", { count: draft.seoTitle.length, max: 70 })}</span>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.metaDescription")}</span>
          <textarea dir={contentDir} lang={locale} className={textAreaClassName} maxLength={165} onChange={(e) => onChange({ seoDescription: e.target.value })} rows={2} value={draft.seoDescription} />
          <span className="text-[0.66rem] text-[#526b6f]">{t("editor.seo.chars", { count: draft.seoDescription.length, max: 165 })}</span>
        </label>
        <div className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.visibility")}</span>
          <EditorialSegmented
            ariaLabel={t("editor.seo.visibility")}
            onChange={(value) => onChange({ visibility: value as "index" | "noindex" })}
            options={[
              { value: "index" as const, label: t("visibility.index") },
              { value: "noindex" as const, label: t("visibility.noindex") },
            ]}
            size="sm"
            value={draft.visibility}
          />
          <EditorialChip dot tone={visibilityTone(draft.visibility)}>
            {t(`visibility.${draft.visibility}`)}
          </EditorialChip>
        </div>
        <div className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.canonical")}</span>
          <p className="truncate rounded-xl bg-[#eef2f1] px-3 py-2 font-mono text-[0.72rem] text-[#3f5957]" dir="ltr" translate="no">
            {canonical}
          </p>
          <span className="text-[0.66rem] text-[#526b6f]">{t("editor.seo.canonicalHint")}</span>
        </div>
        <label className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.ogTitle")}</span>
          <input dir={contentDir} lang={locale} className={cn(editorialFieldClassName, "rounded-xl")} onChange={(e) => onChange({ ogTitle: e.target.value })} value={draft.ogTitle} />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.ogDescription")}</span>
          <textarea dir={contentDir} lang={locale} className={textAreaClassName} onChange={(e) => onChange({ ogDescription: e.target.value })} rows={2} value={draft.ogDescription} />
        </label>

        {/* SERP preview */}
        <div className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.serpPreview")}</span>
          <div className="rounded-xl bg-white p-3 ring-1 ring-inset ring-[#142d3216]" dir={contentDir} lang={locale}>
            <p className="truncate font-mono text-[0.66rem] text-[#3f7d52]" dir="ltr" translate="no">annuaire-sante.ma{canonical}</p>
            <p className="mt-0.5 truncate text-[0.9rem] font-[600] text-[#1a34a8]">{draft.seoTitle || draft.title || t("editor.seo.untitled")}</p>
            <p className="mt-0.5 line-clamp-2 text-[0.76rem] text-[#4d5d69]">{draft.seoDescription || draft.excerpt || t("editor.seo.noDescription")}</p>
          </div>
        </div>

        {/* Social preview */}
        <div className="grid gap-1.5">
          <span className="text-[0.72rem] font-[720] text-[#526b6f]">{t("editor.seo.socialPreview")}</span>
          <div className="overflow-hidden rounded-xl ring-1 ring-inset ring-[#142d3216]">
            <div className="grid aspect-[1.91/1] place-items-center bg-[#e6edeb] text-[0.7rem] font-[640] text-[#526b6f]">
              {draft.ogImageMediaId ? draft.ogImageMediaId : t("editor.seo.noImage")}
            </div>
            <div className="bg-white p-2.5" dir={contentDir} lang={locale}>
              <p className="truncate text-[0.8rem] font-[680] text-[#1b3034]">{draft.ogTitle || draft.seoTitle || draft.title || t("editor.seo.untitled")}</p>
              <p className="mt-0.5 line-clamp-1 text-[0.7rem] text-[#526b6f]">{draft.ogDescription || draft.seoDescription || ""}</p>
            </div>
          </div>
        </div>
      </div>
    </EditorialPanel>
  );
}

function ReadinessPanel({ draft, author, canonical, hasDiscovery, locale }: {
  draft: EditorialLocaleVersion;
  author: string;
  canonical: string;
  hasDiscovery: boolean;
  locale: EditorialLocale;
}) {
  const t = useTranslations("studio");
  const checks: { key: string; done: boolean }[] = [
    { key: "title", done: draft.title.trim().length > 0 },
    { key: "metaDescription", done: draft.seoDescription.trim().length > 0 },
    { key: "canonical", done: /^\/(fr|ar|en)\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(canonical) },
    { key: "author", done: author.length > 0 },
    { key: "featuredImage", done: EDITORIAL_MEDIA.some(media => media.id === draft.featuredImageMediaId) },
    { key: "imageAlt", done: Boolean(EDITORIAL_MEDIA.find((media) => media.id === draft.featuredImageMediaId)?.alt[locale]?.trim()) },
    { key: "discovery", done: hasDiscovery },
    { key: "sources", done: draft.sources.length > 0 },
    { key: "indexability", done: draft.visibility === "index" || draft.visibility === "noindex" },
  ];
  const done = checks.filter((c) => c.done).length;
  return (
    <EditorialPanel title={t("editor.readiness.title")}>
      <p className="mb-2 text-[0.72rem] font-[680] text-[#526b6f]">
        {t("editor.readiness.summary", { done, total: checks.length })}
      </p>
      <ul className="grid gap-1.5">
        {checks.map((check) => (
          <li className="flex items-center gap-2 text-[0.78rem]" key={check.key}>
            <span
              aria-hidden="true"
              className={cn(
                "grid size-4 place-items-center rounded-full",
                check.done ? "bg-[#e7f6ee] text-[#176849]" : "bg-[#eef2f1] text-[#93a2a0]",
              )}
            >
              {check.done ? <Check size={11} strokeWidth={3} /> : <Minus size={11} strokeWidth={3} />}
            </span>
            <span className={check.done ? "text-[#29464b]" : "text-[#526b6f]"}>
              {t(`editor.readiness.checks.${check.key}` as never)}
            </span>
            <span className="sr-only">
              {check.done ? t("editor.readiness.ok") : t("editor.readiness.missing")}
            </span>
          </li>
        ))}
      </ul>
    </EditorialPanel>
  );
}

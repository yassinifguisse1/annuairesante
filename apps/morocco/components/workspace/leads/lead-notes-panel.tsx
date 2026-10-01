"use client";

import { LoaderCircle, LockKeyhole, Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import type { LeadCrmActions } from "@/components/workspace/leads/lead-crm-types";
import {
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { LeadNoteDto } from "@/convex/leads/crmValidators";
import { formatDate, formatTime } from "@/i18n/format";
import { isCrmStaleError } from "@/lib/lead-errors";

type MutationState = "idle" | "submitting" | "success" | "conflict" | "error";

const textareaClassName =
  "min-h-24 w-full resize-y rounded-lg border border-[#142d3220] bg-[#fcfcfa] px-3.5 py-3 text-[0.95rem] leading-6 text-[#142d32] outline-none transition-[border-color,box-shadow,background-color] placeholder:text-[#6b8185] focus:border-[#087f78] focus:bg-white focus:ring-3 focus:ring-[#087f7820] motion-reduce:transition-none";

export function LeadNotesPanel({
  actions,
  notes,
  onLoadMore,
  paginationStatus,
}: {
  actions: LeadCrmActions;
  notes: LeadNoteDto[];
  onLoadMore(): void;
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
}) {
  const t = useTranslations("leadCrm");
  const [content, setContent] = useState("");
  const [state, setState] = useState<MutationState>("idle");
  const [composerOpen, setComposerOpen] = useState(false);
  const textareaId = useId();

  async function addNote() {
    if (state === "submitting" || content.trim().length === 0) return;
    setState("submitting");
    try {
      await actions.createNote(content);
      setContent("");
      setState("success");
      setComposerOpen(false);
    } catch {
      setState("error");
    }
  }

  return (
    <section className="rounded-xl border border-[#142d3214] bg-white p-4 min-[640px]:p-5" aria-labelledby="lead-notes-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-notes-heading">{t("notes.title")}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#567176]">
            <LockKeyhole aria-hidden="true" size={14} />
            {t("notes.privateDescription")}
          </p>
        </div>
        <button
          aria-controls="lead-note-composer"
          aria-expanded={composerOpen}
          className={secondaryButtonClassName}
          onClick={() => {
            setComposerOpen((value) => !value);
            setState("idle");
          }}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          {t("notes.add")}
        </button>
      </div>

      {composerOpen ? <div className="mt-4 grid gap-3 rounded-lg border border-[#142d3214] bg-[#fcfcfa] p-4" id="lead-note-composer">
        <label className="text-sm font-bold text-[#29464b]" htmlFor={textareaId}>{t("notes.addLabel")}</label>
        <textarea
          className={textareaClassName}
          disabled={state === "submitting"}
          id={textareaId}
          maxLength={4_000}
          name="lead-note"
          onChange={(event) => setContent(event.target.value)}
          placeholder={t("notes.placeholder")}
          value={content}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#567176]">{content.length}/4000</span>
          <button
            aria-busy={state === "submitting" || undefined}
            className={primaryButtonClassName}
            disabled={state === "submitting" || content.trim().length === 0}
            onClick={() => void addNote()}
            type="button"
          >
            {state === "submitting" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={16} /> : null}
            {state === "submitting" ? t("common.saving") : t("notes.add")}
          </button>
        </div>
        <MutationFeedback state={state} success={t("notes.added")} />
      </div> : null}

      <div className="mt-4 grid gap-3">
        {paginationStatus === "LoadingFirstPage" ? <p className="text-sm text-[#567176]">{t("common.loading")}</p> : null}
        {paginationStatus !== "LoadingFirstPage" && notes.length === 0 ? <p className="rounded-xl bg-[#f4f8f6] p-4 text-sm text-[#567176]">{t("notes.empty")}</p> : null}
        {notes.map((note) => <NoteCard actions={actions} key={note.id} note={note} />)}
      </div>
      {paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore" ? (
        <button className={`${secondaryButtonClassName} mt-4`} disabled={paginationStatus === "LoadingMore"} onClick={onLoadMore} type="button">
          {paginationStatus === "LoadingMore" ? t("common.loading") : t("common.loadMore")}
        </button>
      ) : null}
    </section>
  );
}

function NoteCard({ actions, note }: { actions: LeadCrmActions; note: LeadNoteDto }) {
  const t = useTranslations("leadCrm");
  const locale = useLocale();
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [content, setContent] = useState(note.content);
  const [syncedUpdatedAt, setSyncedUpdatedAt] = useState(note.updatedAt);
  const [state, setState] = useState<MutationState>("idle");
  const editId = useId();

  // A stale mutation is followed by a reactive query update. Reconcile the
  // editor to that server version instead of leaving stale text in the form.
  if (note.updatedAt !== syncedUpdatedAt) {
    setSyncedUpdatedAt(note.updatedAt);
    setContent(note.content);
    setMode("view");
  }

  async function save() {
    if (state === "submitting" || content.trim().length === 0) return;
    setState("submitting");
    try {
      await actions.updateNote(note, content);
      setMode("view");
      setState("success");
    } catch (error) {
      setState(isCrmStaleError(error) ? "conflict" : "error");
    }
  }

  async function remove() {
    if (state === "submitting") return;
    setState("submitting");
    try {
      await actions.deleteNote(note);
    } catch (error) {
      setMode("view");
      setState(isCrmStaleError(error) ? "conflict" : "error");
    }
  }

  return (
    <article className="rounded-xl border border-[#142d3214] bg-[#fcfcfa] p-4">
      {mode === "edit" ? (
        <div className="grid gap-3">
          <label className="text-sm font-bold text-[#29464b]" htmlFor={editId}>{t("notes.editLabel")}</label>
          <textarea className={textareaClassName} id={editId} maxLength={4_000} name="lead-note-edit" onChange={(event) => setContent(event.target.value)} value={content} />
          <div className="flex flex-wrap gap-2">
            <button className={primaryButtonClassName} disabled={state === "submitting" || content.trim().length === 0} onClick={() => void save()} type="button">{t("common.save")}</button>
            <button className={secondaryButtonClassName} disabled={state === "submitting"} onClick={() => { setContent(note.content); setMode("view"); setState("idle"); }} type="button">{t("common.cancel")}</button>
          </div>
        </div>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-6 text-[#29464b]" dir="auto">{note.content}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#567176]">
            <span>{t(`actor.${note.actor}`)} · <time dateTime={new Date(note.updatedAt).toISOString()}>{formatDate(note.updatedAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} · {formatTime(note.updatedAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}</time></span>
            {mode === "confirmDelete" ? null : (
              <div className="flex flex-wrap gap-2">
                <button className={`${secondaryButtonClassName} px-4`} onClick={() => { setMode("edit"); setState("idle"); }} type="button"><Pencil aria-hidden="true" size={15} />{t("notes.edit")}</button>
                <button className={`${dangerButtonClassName} px-4`} onClick={() => { setMode("confirmDelete"); setState("idle"); }} type="button"><Trash2 aria-hidden="true" size={15} />{t("notes.delete")}</button>
              </div>
            )}
          </div>
          {mode === "confirmDelete" ? (
            <div aria-label={t("notes.deleteConfirmationTitle")} aria-live="assertive" className="mt-4 rounded-xl border border-[#7a1f1f40] bg-[#fff8f7] p-4" role="alert">
              <p className="font-bold text-[#7a1f1f]">{t("notes.deleteConfirmationTitle")}</p>
              <p className="mt-1 text-sm text-[#5f4444]">{t("notes.deleteConfirmation")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={dangerButtonClassName} disabled={state === "submitting"} onClick={() => void remove()} type="button">{t("notes.confirmDelete")}</button>
                <button className={secondaryButtonClassName} disabled={state === "submitting"} onClick={() => setMode("view")} type="button">{t("common.cancel")}</button>
              </div>
            </div>
          ) : null}
        </>
      )}
      <MutationFeedback state={state} success={t("notes.updated")} />
    </article>
  );
}

function MutationFeedback({ state, success }: { state: MutationState; success: string }) {
  const t = useTranslations("leadCrm");
  const message = state === "success" ? success : state === "conflict" ? t("errors.conflict") : state === "error" ? t("errors.generic") : "";
  return <p aria-live="polite" className={state === "conflict" || state === "error" ? "text-sm font-semibold text-[#9b2c2c]" : "text-sm font-semibold text-[#0f6b54]"} role="status">{message}</p>;
}

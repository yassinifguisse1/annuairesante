"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { LoaderCircle, LockKeyhole, Pencil, Plus, StickyNote } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { LeadNotesSkeleton } from "@/components/loading/lead-skeletons";
import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LEAD_NOTE_MAX_LENGTH, type LeadNoteDto, type LeadProviderRef } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const pageSize = 10;

const noteErrorKeys = {
  INVALID_LEAD_NOTE: "invalidBody",
  LEAD_NOTE_NOT_FOUND: "unavailable",
  LEAD_NOTE_CHANGED: "changed",
  LEAD_NOTE_FORBIDDEN: "forbidden",
  LEAD_NOT_FOUND: "unavailable",
  FORBIDDEN: "unavailable",
  COUNTRY_USER_INACTIVE: "unavailable",
} as const;

function noteErrorKey(error: unknown) {
  const code = getConvexErrorCode(error);
  return code && Object.hasOwn(noteErrorKeys, code)
    ? noteErrorKeys[code as keyof typeof noteErrorKeys]
    : "saveError";
}

type NoteScope = { leadId: Id<"leads">; provider: LeadProviderRef };

export function LeadNotes({ leadId, provider }: NoteScope) {
  const t = useTranslations("leadsInbox.notes");
  const [announcement, setAnnouncement] = useState("");
  const [composing, setComposing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const notes = usePaginatedQuery(api.leads.notes.listLeadNotes, { leadId, provider }, {
    initialNumItems: pageSize,
  });
  const addNote = useMutation(api.leads.notes.addLeadNote);

  function closeComposer() {
    setComposing(false);
    requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true }));
  }

  function afterRemoval() {
    setAnnouncement(t("removed"));
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span className={overviewIconClass}><StickyNote aria-hidden="true" size={18} /></span>
            <CardTitle ref={heading} tabIndex={-1}>{t("title")}</CardTitle>
          </div>
          {!composing && (
            <Button ref={addButton} variant="outline" onClick={() => setComposing(true)}>
              <Plus aria-hidden="true" /> {t("add")}
            </Button>
          )}
        </div>
        <CardDescription className="mt-1.5 flex items-baseline gap-1.5">
          <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 self-center" /> {t("privacy")}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {composing && (
          <div className="rounded-xl border border-[#deebe3] bg-[#f6faf8] p-3.5">
            <NoteEditor onCancel={closeComposer} onSave={async (body) => {
              await addNote({ leadId, provider, body });
              setAnnouncement(t("added"));
              closeComposer();
            }} />
          </div>
        )}
        <output className="sr-only">{announcement}</output>

        {notes.status === "LoadingFirstPage" && (
          <LeadNotesSkeleton />
        )}
        {notes.status === "Exhausted" && notes.results.length === 0 && (
          <p className="rounded-lg bg-[#f3f7f5] px-4 py-3.5 text-sm text-[#50676b]">{t("empty")}</p>
        )}
        {notes.results.length > 0 && (
          <ul className="divide-y divide-[#e0eae5] border-y border-[#e0eae5]" aria-label={t("title")}>
            {notes.results.map((note) => (
              <LeadNoteItem
                key={note.id}
                leadId={leadId}
                note={note}
                onRemoved={afterRemoval}
                onSaved={() => setAnnouncement(t("saved"))}
                provider={provider}
              />
            ))}
          </ul>
        )}
        {(notes.status === "CanLoadMore" || notes.status === "LoadingMore") && (
          <Button
            className="justify-self-start"
            disabled={notes.status === "LoadingMore"}
            onClick={() => notes.loadMore(pageSize)}
            variant="outline"
          >
            {t(notes.status === "LoadingMore" ? "loading" : "loadMore")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function LeadNoteItem({ leadId, note, provider, onRemoved, onSaved }: NoteScope & {
  note: LeadNoteDto;
  onRemoved: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("leadsInbox.notes");
  const locale = useLocale();
  const [editing, setEditing] = useState<LeadNoteDto | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const updateNote = useMutation(api.leads.notes.updateLeadNote);
  const removeNote = useMutation(api.leads.notes.removeLeadNote);

  function closeEditor() {
    setEditing(null);
    requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
  }

  function noteTime(value: number) {
    return (
      <time dateTime={new Date(value).toISOString()}>
        {formatDate(value, locale, { dateStyle: "medium", timeStyle: "medium", timeZone: countryConfig.timeZone })}
      </time>
    );
  }

  return (
    <li className="grid min-w-0 gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
        <div className="grid gap-0.5 text-sm text-[#50676b]">
          {note.authorDisplayName !== null && (
            <bdi className="font-semibold wrap-anywhere text-[#29464b]">{note.authorDisplayName}</bdi>
          )}
          <span>{t("created")} {noteTime(note.createdAt)}</span>
          {(note.revision > 1 || note.updatedAt > note.createdAt) && <span>{t("edited")} {noteTime(note.updatedAt)}</span>}
        </div>
        {!editing && (note.canEdit || note.canDelete) && (
          <div className="flex flex-wrap items-center gap-1">
            {note.canEdit && (
              <Button onClick={() => setEditing(note)} ref={editButton} variant="ghost">
                <Pencil aria-hidden="true" />
                {t("edit")}
              </Button>
            )}
            {note.canDelete && <ApprovalDialog
              key={note.revision}
              cancelLabel={t("cancel")}
              confirmLabel={t("remove")}
              description={t("removeDescription")}
              destructive
              getErrorMessage={(error) => t(noteErrorKey(error), { max: LEAD_NOTE_MAX_LENGTH })}
              onConfirm={async () => {
                await removeNote({ leadId, provider, noteId: note.id, expectedRevision: note.revision });
                onRemoved();
              }}
              pendingLabel={t("removing")}
              title={t("removeTitle")}
              triggerLabel={t("remove")}
            />}
          </div>
        )}
      </div>
      {editing ? (
        <NoteEditor
          note={editing}
          onCancel={closeEditor}
          onSave={async (body) => {
            await updateNote({ leadId, provider, noteId: editing.id, expectedRevision: editing.revision, body });
            closeEditor();
            onSaved();
          }}
        />
      ) : (
        <p className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere text-[#29464b]" dir="auto">{note.body}</p>
      )}
    </li>
  );
}

function NoteEditor({ note, onCancel, onSave }: {
  note?: LeadNoteDto;
  onCancel: () => void;
  onSave: (body: string) => Promise<void>;
}) {
  const t = useTranslations("leadsInbox.notes");
  const [body, setBody] = useState(note?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const editing = note !== undefined;

  useEffect(() => {
    input.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !body.trim() || body.trim() === note?.body) return;
    saving.current = true;
    setPending(true);
    setError(null);
    try {
      await onSave(body);
    } catch (failure) {
      setError(t(noteErrorKey(failure), { max: LEAD_NOTE_MAX_LENGTH }));
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <form aria-busy={pending || undefined} className="grid gap-2" onSubmit={submit}>
      <label className="text-sm font-semibold text-[#29464b]" htmlFor={fieldId}>
        {t(editing ? "editLabel" : "addLabel")}
      </label>
      <textarea
        aria-describedby={error ? errorId : undefined}
        className={cn(fieldClassName, "min-h-24 resize-y rounded-lg bg-white px-3 py-2.5 leading-6")}
        dir="auto"
        id={fieldId}
        maxLength={LEAD_NOTE_MAX_LENGTH}
        onChange={(event) => setBody(event.currentTarget.value)}
        readOnly={pending}
        ref={input}
        required
        rows={3}
        value={body}
      />
      {error && <p className="text-sm text-[#942529]" id={errorId} role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={pending || !body.trim() || body.trim() === note?.body} type="submit">
          {pending && <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {!pending && !editing && <Plus aria-hidden="true" />}
          {t(pending ? "saving" : editing ? "save" : "add")}
        </Button>
        <Button disabled={pending} onClick={onCancel} variant="ghost">{t("cancel")}</Button>
      </div>
    </form>
  );
}

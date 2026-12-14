"use client";

import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  SettingsFeedback,
  SettingsRemoveButton,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import {
  WorkspaceDataTable,
  workspaceTableActionClass,
} from "@/components/workspace/workspace-data-table";
import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";

type EditorProps<Row, Draft> = {
  row: Row | null;
  pending: boolean;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (draft: Draft) => Promise<boolean>;
};

type ExtraRowActionHelpers = {
  disabled: boolean;
  pendingKey: string | null;
  runAction: (
    operation: () => Promise<unknown>,
    key: string,
    successMessage?: string,
  ) => Promise<boolean>;
};

export function SettingsDataTable<Row extends object, Draft>({
  rows,
  rowId,
  rowName,
  label,
  empty,
  addLabel,
  columns,
  columnClasses,
  onAdd,
  onEdit,
  onRemove,
  renderEditor,
  renderDetails,
  renderExtraRowActions,
}: {
  rows: Row[];
  rowId: (row: Row) => string;
  rowName: (row: Row) => string;
  label: string;
  empty: ReactNode;
  addLabel: string;
  columns: ColumnDef<Row>[];
  columnClasses?: Record<string, string>;
  onAdd: (draft: Draft) => Promise<unknown>;
  onEdit: (row: Row, draft: Draft) => Promise<unknown>;
  onRemove: (row: Row) => Promise<unknown>;
  renderEditor: (props: EditorProps<Row, Draft>) => ReactNode;
  renderDetails?: (row: Row) => ReactNode;
  renderExtraRowActions?: (
    row: Row,
    helpers: ExtraRowActionHelpers,
  ) => ReactNode;
}) {
  const t = useTranslations("provider");
  const action = useSettingsAction();
  const [editor, setEditor] = useState<Row | "add" | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const editing = editor !== null && editor !== "add" ? editor : null;
  const editingId = editing ? rowId(editing) : undefined;
  const editingAvailable =
    editing && rows.some((row) => rowId(row) === editingId);
  const formOpen = editor !== null;

  function openEditor(next: Row | "add", button: HTMLButtonElement) {
    action.clear();
    trigger.current = button;
    setEditor(next);
  }

  function closeEditor() {
    setEditor(null);
    requestAnimationFrame(() => {
      (trigger.current?.isConnected
        ? trigger.current
        : addButton.current
      )?.focus();
    });
  }

  function cancelEditor() {
    action.clear();
    closeEditor();
  }

  function editorFor(row: Row | null) {
    return (
      <EditorPanel
        title={row ? t("settings.editItem", { name: rowName(row) }) : addLabel}
      >
        {renderEditor({
          row,
          pending: action.busy,
          onCancel: cancelEditor,
          onChange: action.clear,
          onSubmit: async (draft) => {
            const saved = await (row
              ? action.run("save", () => onEdit(row, draft))
              : action.run("add", () => onAdd(draft)));
            if (saved) closeEditor();
            return saved;
          },
        })}
        <SettingsFeedback feedback={action.feedback} />
      </EditorPanel>
    );
  }

  function renderRowActions(row: Row) {
    const rowDisabled = formOpen || action.busy;
    return (
      <div className="flex flex-wrap justify-end gap-x-1">
        {renderExtraRowActions?.(row, {
          disabled: rowDisabled,
          pendingKey: action.pending,
          runAction: (operation, key, successMessage) =>
            action.run("save", operation, key, successMessage),
        })}
        <button
          aria-label={t("settings.editItem", { name: rowName(row) })}
          className={`${workspaceTableActionClass} px-2 disabled:opacity-50`}
          disabled={rowDisabled}
          onClick={(event) => openEditor(row, event.currentTarget)}
          type="button"
        >
          <Pencil aria-hidden="true" className="hidden sm:block" size={15} />
          {t("settings.edit")}
        </button>
        <SettingsRemoveButton
          disabled={rowDisabled}
          name={rowName(row)}
          onRemove={() => onRemove(row)}
          onRemoved={action.removed}
        />
      </div>
    );
  }
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns: [...columns, { id: "actions", header: t("settings.actions") }],
    getRowId: rowId,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex justify-end">
        <button
          className={primaryButtonClassName}
          disabled={formOpen || action.busy}
          onClick={(event) => openEditor("add", event.currentTarget)}
          ref={addButton}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          {addLabel}
        </button>
      </div>
      {!formOpen && <SettingsFeedback feedback={action.feedback} />}
      {editor === "add" && editorFor(null)}
      {editing && !editingAvailable && !action.busy && (
        <div className="grid justify-items-start gap-3">
          <SettingsFeedback
            feedback={{
              kind: "error",
              message: t("errors.settingsEntryChanged"),
            }}
          />
          <button
            className={secondaryButtonClassName}
            onClick={cancelEditor}
            type="button"
          >
            {t("settings.cancel")}
          </button>
        </div>
      )}
      <div className="min-w-0 overflow-hidden rounded-xl border border-[#dce6e3]">
        <WorkspaceDataTable
          columnClasses={{ ...columnClasses, actions: "text-end" }}
          empty={
            typeof empty === "string" ? (
              <p className="text-center text-[#50676b]">{empty}</p>
            ) : (
              empty
            )
          }
          label={label}
          renderRowActions={renderRowActions}
          renderRowDetails={(row) =>
            editing && rowId(row) === editingId
              ? editorFor(editing)
              : !formOpen && renderDetails?.(row)
          }
          table={table}
        />
      </div>
    </div>
  );
}

function EditorPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <div className="grid min-w-0 gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-3 sm:p-4">
      <h3
        className="font-semibold wrap-anywhere text-[#142d32]"
        ref={heading}
        tabIndex={-1}
      >
        {title}
      </h3>
      {children}
    </div>
  );
}

"use client";

import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useMutation } from "convex/react";
import { MapPin, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { LocationAddressForm } from "@/components/workspace/location-address-form";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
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
import { api } from "@/convex/_generated/api";
import type { AppLocale } from "@/i18n/locales";

type Location = ProfessionalWorkspace["locations"][number];
type Editor = "add" | Location;

const COLUMN_CLASSES = {
  city: "hidden sm:table-cell",
  actions: "text-end",
};

export function ProfessionalLocationsSettings({
  workspace,
  locale,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const action = useSettingsAction();
  const create = useMutation(
    api.professionals.selfService.createMyProfessionalLocation,
  );
  const update = useMutation(
    api.professionals.selfService.updateMyProfessionalLocation,
  );
  const archive = useMutation(
    api.professionals.selfService.archiveMyProfessionalLocation,
  );
  const [editor, setEditor] = useState<Editor | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const professionalId = workspace.managed._id;
  const editing = editor && editor !== "add" ? editor : null;
  const editingAvailable =
    editing &&
    workspace.locations.some(
      ({ professionalLocationId }) =>
        professionalLocationId === editing.professionalLocationId,
    );

  function openEditor(next: Editor, button: HTMLButtonElement) {
    action.clear();
    opener.current = button;
    setEditor(next);
  }

  function closeEditor() {
    setEditor(null);
    requestAnimationFrame(() => opener.current?.focus());
  }

  const columns: ColumnDef<Location>[] = [
    {
      id: "address",
      header: t("addressLine1"),
      cell: ({ row: { original: location } }) => (
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-[#eaf4f1] text-[#09645f] sm:grid">
            <MapPin aria-hidden="true" size={16} />
          </span>
          <div className="grid min-w-0 gap-1">
            <p className="font-semibold wrap-anywhere text-[#142d32]">
              <bdi>{location.addressLine1}</bdi>
            </p>
            {location.addressLine2 && (
              <p className="wrap-anywhere text-[#50676b]">
                <bdi>{location.addressLine2}</bdi>
              </p>
            )}
            <p className="text-xs text-[#50676b] sm:hidden">
              {catalogLabel(location.city, locale)}
              {location.postalCode && (
                <>
                  {" "}
                  · <bdi>{location.postalCode}</bdi>
                </>
              )}
            </p>
            {location.isPrimary && (
              <Badge className="w-fit border-[#bddfd5] bg-[#edf8f4] text-[#126044]">
                {t("isPrimary")}
              </Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      id: "city",
      header: t("city"),
      cell: ({ row: { original: location } }) => (
        <div className="grid gap-1">
          <span>{catalogLabel(location.city, locale)}</span>
          {location.postalCode && (
            <bdi className="text-xs text-[#50676b]">{location.postalCode}</bdi>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: t("settings.actions"),
      cell: ({ row: { original: location } }) => (
        <div className="flex flex-wrap justify-end gap-x-1">
          <button
            aria-label={t("settings.editItem", { name: location.addressLine1 })}
            className={`${workspaceTableActionClass} px-2 disabled:opacity-50`}
            disabled={editor !== null || action.busy}
            onClick={(event) => openEditor(location, event.currentTarget)}
            type="button"
          >
            <Pencil aria-hidden="true" className="hidden sm:block" size={15} />
            {t("settings.edit")}
          </button>
          <SettingsRemoveButton
            disabled={editor !== null || action.busy}
            name={location.addressLine1}
            onRemove={() =>
              archive({ professionalId, locationId: location.locationId })
            }
            onRemoved={action.removed}
          />
        </div>
      ),
    },
  ];
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: workspace.locations,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (location) => location.professionalLocationId,
  });

  return (
    <DashboardSection
      description={t("professionalLocationsHelp")}
      title={t("nav.locations")}
    >
      <div className="flex justify-end">
        <button
          className={primaryButtonClassName}
          disabled={editor !== null || action.busy}
          onClick={(event) => openEditor("add", event.currentTarget)}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          {t("addLocation")}
        </button>
      </div>
      {editor === null && <SettingsFeedback feedback={action.feedback} />}
      {editor === "add" && (
        <LocationAddressForm
          feedback={action.feedback}
          onCancel={() => {
            action.clear();
            closeEditor();
          }}
          onChange={action.clear}
          onSubmit={async (address) => {
            if (
              await action.run("add", () =>
                create({
                  ...address,
                  professionalId,
                  isPrimary: workspace.locations.length === 0,
                }),
              )
            )
              closeEditor();
          }}
          pending={action.busy}
        />
      )}
      {editing && !editingAvailable && (
        <div className="grid justify-items-start gap-3">
          <SettingsFeedback
            feedback={{ kind: "error", message: t("errors.unavailableItem") }}
          />
          <button
            className={secondaryButtonClassName}
            onClick={() => {
              action.clear();
              closeEditor();
            }}
            type="button"
          >
            {t("settings.cancel")}
          </button>
        </div>
      )}
      <div className="min-w-0 overflow-hidden rounded-xl border border-[#dce6e3]">
        <WorkspaceDataTable
          columnClasses={COLUMN_CLASSES}
          empty={
            <div className="flex flex-col items-center gap-3 text-center text-[#50676b]">
              <span className="grid size-10 place-items-center rounded-xl bg-[#eaf4f1] text-[#09645f]">
                <MapPin aria-hidden="true" size={18} />
              </span>
              <p>{t("emptyLocations")}</p>
            </div>
          }
          label={t("nav.locations")}
          renderRowDetails={(row) =>
            editing &&
            editing.professionalLocationId === row.professionalLocationId ? (
              <LocationAddressForm
                feedback={action.feedback}
                initial={editing}
                onCancel={() => {
                  action.clear();
                  closeEditor();
                }}
                onChange={action.clear}
                onSubmit={async (address) => {
                  if (
                    await action.run("save", () =>
                      update({
                        ...address,
                        professionalId,
                        professionalLocationId: editing.professionalLocationId,
                        expectedLocationId: editing.locationId,
                        expectedUpdatedAt: editing.addressUpdatedAt,
                      }),
                    )
                  )
                    closeEditor();
                }}
                pending={action.busy}
              />
            ) : null
          }
          table={table}
        />
      </div>
    </DashboardSection>
  );
}

"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMutation } from "convex/react";
import { LoaderCircle, MapPin, Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  LocationAddressForm,
  type Address,
} from "@/components/workspace/location-address-form";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { api } from "@/convex/_generated/api";
import type { AppLocale } from "@/i18n/locales";

type Location = ProfessionalWorkspace["locations"][number];
export function ProfessionalLocationsSettings({
  workspace,
  locale,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const create = useMutation(
    api.professionals.selfService.createMyProfessionalLocation,
  );
  const update = useMutation(
    api.professionals.selfService.updateMyProfessionalLocation,
  );
  const archive = useMutation(
    api.professionals.selfService.archiveMyProfessionalLocation,
  );
  const setPrimary = useMutation(
    api.professionals.primaryActions.setMyProfessionalLocationPrimary,
  );
  const professionalId = workspace.managed._id;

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
  ];

  return (
    <DashboardSection
      description={t("professionalLocationsHelp")}
      title={t("nav.locations")}
    >
      <SettingsDataTable
        addLabel={t("addLocation")}
        columnClasses={{ city: "hidden sm:table-cell" }}
        columns={columns}
        empty={
          <div className="flex flex-col items-center gap-3 text-center text-[#50676b]">
            <span className="grid size-10 place-items-center rounded-xl bg-[#eaf4f1] text-[#09645f]">
              <MapPin aria-hidden="true" size={18} />
            </span>
            <p>{t("emptyLocations")}</p>
          </div>
        }
        label={t("nav.locations")}
        onAdd={(address: Address) =>
          create({
            ...address,
            professionalId,
            isPrimary: workspace.locations.length === 0,
          })
        }
        onEdit={(location, address) =>
          update({
            ...address,
            professionalId,
            professionalLocationId: location.professionalLocationId,
            expectedLocationId: location.locationId,
            expectedUpdatedAt: location.addressUpdatedAt,
          })
        }
        onRemove={({ locationId }) => archive({ professionalId, locationId })}
        renderExtraRowActions={(location, { disabled, pendingKey, runAction }) => {
          if (location.isPrimary) return null;
          const actionKey = `primary:${location.professionalLocationId}`;
          const isPending = pendingKey === actionKey;
          return (
            <button
              className={`${workspaceTableActionClass} px-2 disabled:opacity-50`}
              disabled={disabled}
              onClick={() =>
                void runAction(
                  () =>
                    setPrimary({
                      professionalId,
                      professionalLocationId: location.professionalLocationId,
                    }),
                  actionKey,
                  t("settings.primaryUpdated"),
                )
              }
              type="button"
            >
              {isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="shrink-0 animate-spin motion-reduce:animate-none"
                  size={15}
                />
              ) : (
                <Star aria-hidden="true" className="hidden sm:block" size={15} />
              )}
              {isPending ? t("settings.settingPrimary") : t("settings.setPrimary")}
            </button>
          );
        }}
        renderEditor={({ row, ...editorProps }) => (
          <LocationAddressForm
            embedded
            {...(row ? { initial: row } : {})}
            {...editorProps}
          />
        )}
        rowId={({ professionalLocationId }) => professionalLocationId}
        rowName={({ addressLine1 }) => addressLine1}
        rows={workspace.locations}
      />
    </DashboardSection>
  );
}

"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { catalogLabel } from "@/components/workspace/catalog-label";
import { ContactSettings } from "@/components/workspace/contact-method-form";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { ProviderCoverageSettings } from "@/components/workspace/provider-coverage-settings";
import { ProviderServicesSettings } from "@/components/workspace/provider-services-settings";
import {
  SettingsActionButton,
  SettingsSelect,
} from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";

type ListingProps = { workspace: ProfessionalWorkspace; locale: AppLocale };

export function ProfessionalServicesSettings({
  workspace,
  locale,
}: ListingProps) {
  const add = useMutation(api.professionals.relations.assignService);
  const edit = useMutation(api.professionals.relations.updateServiceAssignment);
  const remove = useMutation(api.professionals.relations.removeService);
  const professionalId = workspace.managed._id;
  return (
    <ProviderServicesSettings
      assigned={workspace.services}
      locale={locale}
      onAdd={(serviceId) => add({ professionalId, serviceId })}
      onEdit={(row, serviceId) =>
        edit({
          professionalId,
          assignmentId: row.assignmentId,
          expectedServiceId: row.serviceId,
          serviceId,
        })
      }
      onRemove={(serviceId) => remove({ professionalId, serviceId })}
    />
  );
}

export function ProfessionalLanguagesSettings({
  workspace,
  locale,
}: ListingProps) {
  const t = useTranslations("provider");
  const add = useMutation(api.professionals.relations.assignLanguage);
  const edit = useMutation(
    api.professionals.relations.updateLanguageAssignment,
  );
  const remove = useMutation(api.professionals.relations.removeLanguage);
  const professionalId = workspace.managed._id;
  const rowName = (row: ProfessionalWorkspace["languages"][number]) =>
    catalogLabel(row, locale);

  return (
    <DashboardSection title={t("nav.languages")}>
      <SettingsDataTable
        addLabel={t("addLanguage")}
        columns={[
          {
            id: "language",
            header: t("settings.language"),
            cell: ({ row }) => (
              <span className="font-semibold wrap-anywhere">
                {rowName(row.original)}
              </span>
            ),
          },
        ]}
        empty={t("emptyLanguages")}
        label={t("nav.languages")}
        onAdd={(languageId: Id<"languages">) =>
          add({ professionalId, languageId })
        }
        onEdit={(row, languageId) =>
          edit({
            professionalId,
            assignmentId: row.assignmentId,
            expectedLanguageId: row.languageId,
            languageId,
          })
        }
        onRemove={({ languageId }) => remove({ professionalId, languageId })}
        renderEditor={({ row, ...props }) => (
          <LanguageSelectionForm
            initial={row}
            assigned={workspace.languages}
            locale={locale}
            {...props}
          />
        )}
        rowId={({ assignmentId }) => assignmentId}
        rowName={rowName}
        rows={workspace.languages}
      />
    </DashboardSection>
  );
}

function LanguageSelectionForm({
  initial,
  assigned,
  locale,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: {
  initial: ProfessionalWorkspace["languages"][number] | null;
  assigned: ProfessionalWorkspace["languages"];
  locale: AppLocale;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (id: Id<"languages">) => Promise<boolean>;
  pending: boolean;
}) {
  const t = useTranslations("provider");
  const languages = useQuery(api.professionals.queries.listSpokenLanguages, {});
  const [languageId, setLanguageId] = useState<Id<"languages"> | "">(
    initial?.languageId ?? "",
  );
  const options = languages?.filter(
    ({ _id }) =>
      _id === initial?.languageId ||
      !assigned.some(({ languageId }) => languageId === _id),
  );
  const currentOptionMissing =
    initial && !options?.some(({ _id }) => _id === initial.languageId);
  const selected = options?.find(({ _id }) => _id === languageId);
  const ready = Boolean(selected && languageId !== initial?.languageId);

  return (
    <form
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      aria-busy={pending}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!pending && ready && selected) await onSubmit(selected._id);
      }}
    >
      <SettingsSelect
        disabled={pending}
        empty={options?.length === 0 && !initial}
        label={t("settings.language")}
        loading={languages === undefined}
        value={languageId}
        onChange={(event) => {
          setLanguageId(event.target.value as Id<"languages"> | "");
          onChange();
        }}
      >
        {currentOptionMissing && (
          <option value={initial.languageId}>
            {catalogLabel(initial, locale)}
          </option>
        )}
        {options?.map((language) => (
          <option key={language._id} value={language._id}>
            {catalogLabel(language, locale)}
          </option>
        ))}
      </SettingsSelect>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          className={secondaryButtonClassName}
          disabled={pending}
          onClick={onCancel}
          type="button"
        >
          {t("settings.cancel")}
        </button>
        <SettingsActionButton
          action={initial ? "save" : "add"}
          disabled={!ready}
          pending={pending}
          type="submit"
        >
          {t(initial ? "save" : "addLanguage")}
        </SettingsActionButton>
      </div>
    </form>
  );
}

export function ProfessionalCoverageSettings({
  workspace,
  locale,
}: ListingProps) {
  const add = useMutation(api.professionals.coverage.addServiceArea);
  const edit = useMutation(api.professionals.coverage.updateServiceArea);
  const remove = useMutation(api.professionals.coverage.removeServiceArea);
  const professionalId = workspace.managed._id;
  return (
    <ProviderCoverageSettings
      kind="professional"
      areas={workspace.serviceAreas}
      locale={locale}
      onAdd={(selection) => add({ professionalId, ...selection })}
      onEdit={(row, selection) =>
        edit({
          professionalId,
          serviceAreaId: row.serviceAreaId,
          expectedUpdatedAt: row.updatedAt,
          ...selection,
        })
      }
      onRemove={(serviceAreaId) => remove({ serviceAreaId })}
    />
  );
}

export function ProfessionalContactsSettings({
  workspace,
}: {
  workspace: ProfessionalWorkspace;
}) {
  const t = useTranslations("provider");
  const add = useMutation(api.professionals.contacts.addContactMethod);
  const edit = useMutation(api.professionals.contacts.updateContactMethod);
  const remove = useMutation(api.professionals.contacts.archiveContactMethod);
  const professionalId = workspace.managed._id;
  return (
    <DashboardSection title={t("nav.contacts")}>
      <ContactSettings
        contacts={workspace.contactMethods}
        onAdd={(draft) => add({ professionalId, ...draft })}
        onEdit={(contactMethodId, draft) => edit({ contactMethodId, ...draft })}
        onRemove={(contactMethodId) => remove({ contactMethodId })}
      />
    </DashboardSection>
  );
}

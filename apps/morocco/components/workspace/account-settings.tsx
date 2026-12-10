"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Building2,
  Check,
  Globe2,
  LoaderCircle,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";

import { ProviderEditorLoading } from "@/components/loading/account-skeletons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
import { CompanyProfileEditor } from "@/components/workspace/company-profile-editor";
import { MyProviderMemberships } from "@/components/workspace/my-provider-memberships";
import { ProfessionalProfileEditor } from "@/components/workspace/professional-profile-editor";
import { SettingsFeedback } from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import {
  providerActivityEntryHref,
  providerEditorHref,
  providerWorkspacePaths,
  resolveProviderEditorSection,
  type ProviderActivityType,
} from "@/domain/account-navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { Link, useRouter } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const actionLinkClass =
  "inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]";
const listingSettings = [
  { type: "professional", Icon: Stethoscope, label: "professionalSettings" },
  { type: "company", Icon: Building2, label: "companySettings" },
] as const;

const scopeDescriptions = {
  personal: "description",
  professional: "professionalSettingsDescription",
  company: "companySettingsDescription",
} as const;

type AccountWorkspaceData = ReturnType<typeof useAccountWorkspace>;
type ListingOption = {
  type: ProviderActivityType;
  slug: string;
  label: string;
};
type RecentListingSlugs = Partial<Record<ProviderActivityType, string>>;

function useProviderSettingsEditor(
  activity: AccountWorkspaceData["editorActivity"],
) {
  const professional = useQuery(
    api.professionals.selfService.getProfessionalWorkspaceBySlug,
    activity?.type === "professional" ? { slug: activity.slug } : "skip",
  );
  const company = useQuery(
    api.companies.selfService.getCompanyWorkspaceBySlug,
    activity?.type === "company" ? { slug: activity.slug } : "skip",
  );
  if (!activity) return undefined;
  return activity.type === "company"
    ? { type: "company" as const, slug: activity.slug, workspace: company }
    : {
        type: "professional" as const,
        slug: activity.slug,
        workspace: professional,
      };
}

type SettingsEditor = NonNullable<ReturnType<typeof useProviderSettingsEditor>>;

function getCurrentListing(
  editor: SettingsEditor | undefined,
): ListingOption | undefined {
  if (!editor?.workspace) return undefined;
  return {
    type: editor.type,
    slug: editor.workspace.managed.slug,
    label: editor.workspace.managed.displayName,
  };
}

function getListingOptions(
  activities: AccountWorkspaceData["activities"],
  current: ListingOption | undefined,
): readonly ListingOption[] {
  const editable = activities.filter((activity) => activity.canManageListing);
  if (
    !current ||
    editable.some(
      ({ type, slug }) => type === current.type && slug === current.slug,
    )
  ) {
    return editable;
  }
  return [...editable, current];
}

function getTabSlug(
  type: ProviderActivityType,
  current: ListingOption | undefined,
  selected: AccountWorkspaceData["selectedActivity"],
  recent: RecentListingSlugs,
  options: readonly ListingOption[],
) {
  if (current?.type === type) return current.slug;
  if (selected?.type === type && selected.canManageListing) return selected.slug;
  return options.find((entry) => entry.type === type && entry.slug === recent[type])?.slug
    ?? options.find((entry) => entry.type === type)?.slug;
}

function buildSettingsTabs({
  editor,
  editorSection,
  current,
  selected,
  recent,
  options,
}: {
  editor: SettingsEditor | undefined;
  editorSection: string | null;
  current: ListingOption | undefined;
  selected: AccountWorkspaceData["selectedActivity"];
  recent: RecentListingSlugs;
  options: readonly ListingOption[];
}) {
  const recentForTabs = { ...recent };
  if (editor?.workspace === null) delete recentForTabs[editor.type];
  const providerTabs = listingSettings.flatMap(({ type, Icon, label }) => {
    const slug = getTabSlug(type, current, selected, recentForTabs, options);
    if (!slug) return [];
    const section =
      type === editor?.type
        ? resolveProviderEditorSection(type, editorSection)
        : undefined;
    return [
      {
        scope: type,
        Icon,
        label,
        href: providerEditorHref(type, slug, section),
      },
    ];
  });
  return [
    {
      scope: "personal",
      Icon: UserRound,
      label: "accountSettings",
      href: pathnames.workspaceAccount,
    } as const,
    ...providerTabs,
  ];
}

export function AccountSettings() {
  const t = useTranslations("account");
  const {
    currentUser,
    activities,
    landingHref,
    selectedActivity,
    editorActivity,
    editorSection,
  } = useAccountWorkspace();
  const editor = useProviderSettingsEditor(editorActivity);
  const current = getCurrentListing(editor);
  const [recent, setRecent] = useState<RecentListingSlugs>({});
  if (current && recent[current.type] !== current.slug) {
    setRecent({ ...recent, [current.type]: current.slug });
  }

  const options = getListingOptions(activities, current);
  const activeScope = editor?.type ?? "personal";
  const backHref = current
    ? providerWorkspacePaths[current.type](current.slug)
    : selectedActivity ? providerActivityEntryHref(selectedActivity) : landingHref;
  const tabs = buildSettingsTabs({
    editor,
    editorSection,
    current,
    selected: selectedActivity,
    recent,
    options,
  });

  return (
    <div className="grid w-full min-w-0 gap-5 sm:gap-6">
      {backHref !== pathnames.workspaceAccount && (
        <Link className={`${actionLinkClass} -mt-2 -mb-2`} href={backHref}>
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={16} />
          {t("backToWorkspace")}
        </Link>
      )}
      <AccountSettingsHeader description={t(scopeDescriptions[activeScope])} />

      {tabs.length > 1 && (
        <nav
          aria-label={t("settingsTitle")}
          className="grid max-w-5xl gap-1 rounded-2xl border border-[#dce6e3] bg-[#edf3f1] p-1.5 sm:grid-flow-col sm:auto-cols-fr"
        >
          {tabs.map(({ scope, Icon, label, href }) => (
            <Link
              aria-current={activeScope === scope ? "page" : undefined}
              className={cn(
                "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]",
                activeScope === scope
                  ? "bg-white text-[#09645f] shadow-sm"
                  : "text-[#345459] hover:bg-white/70",
              )}
              href={href}
              key={scope}
              scroll={false}
            >
              <Icon aria-hidden="true" className="shrink-0" size={17} />
              <span className="min-w-0 wrap-anywhere">{t(label)}</span>
            </Link>
          ))}
        </nav>
      )}

      {editor ? (
        <ProviderSettingsPanel
          editor={editor}
          editorSection={editorSection}
          options={options}
        />
      ) : (
        <>
          <PersonalAccountSettings currentUser={currentUser} />
          <MyProviderMemberships />
        </>
      )}
    </div>
  );
}

export function AccountSettingsHeader({ description }: Readonly<{ description: string }>) {
  const t = useTranslations("account");
  return (
    <header className="grid gap-2 border-s-4 border-[#15857a] py-1 ps-4 sm:ps-5">
      <h1 className="ltr:font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,4vw,2.6rem)] leading-tight font-semibold text-[#142d32] ltr:tracking-tight">
        {t("settingsTitle")}
      </h1>
      <p className="text-sm leading-6 text-[#50676b]">{description}</p>
    </header>
  );
}

function ProviderSettingsPanel({
  editor,
  editorSection,
  options,
}: Readonly<{
  editor: SettingsEditor;
  editorSection: string | null;
  options: readonly ListingOption[];
}>) {
  const t = useTranslations("account");
  const activeListings = options.filter(({ type }) => type === editor.type);

  return (
    <section
      aria-label={t(
        editor.type === "company" ? "companySettings" : "professionalSettings",
      )}
      className="grid min-w-0 gap-4"
    >
      <ProviderSettingsListingPicker
        editor={editor}
        editorSection={editorSection}
        listings={activeListings}
      />
      <ProviderSettingsEditor editor={editor} editorSection={editorSection} />
    </section>
  );
}

function ProviderSettingsListingPicker({
  editor,
  editorSection,
  listings,
}: Readonly<{
  editor: SettingsEditor;
  editorSection: string | null;
  listings: readonly ListingOption[];
}>) {
  const t = useTranslations("account");
  const router = useRouter();
  const id = useId();
  const selectedSlug = listings.some(({ slug }) => slug === editor.slug)
    ? editor.slug
    : "";
  const showPicker =
    listings.length > 1 || (listings.length === 1 && !selectedSlug);
  if (!showPicker) {
    return editor.workspace ? (
      <h2 className="text-xl leading-tight font-semibold text-[#142d32] wrap-anywhere">
        <bdi>{editor.workspace.managed.displayName}</bdi>
      </h2>
    ) : null;
  }

  return (
    <div className="grid w-full max-w-md gap-1.5">
      <label className="text-sm font-semibold text-[#29464b]" htmlFor={id}>
        {t(
          editor.type === "company" ? "companyListing" : "professionalListing",
        )}
      </label>
      <select
        className={fieldClassName}
        id={id}
        onChange={(event) => {
          const listing = listings.find(
            ({ slug }) => slug === event.target.value,
          );
          if (!listing) return;
          const section = resolveProviderEditorSection(
            listing.type,
            editorSection,
          );
          router.push(providerEditorHref(listing.type, listing.slug, section), {
            scroll: false,
          });
        }}
        value={selectedSlug}
      >
        {!selectedSlug && (
          <option disabled value="">
            {t("chooseActivityProfile")}
          </option>
        )}
        {listings.map(({ slug, label }) => (
          <option key={slug} value={slug}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ProviderSettingsEditor({
  editor,
  editorSection,
}: Readonly<{
  editor: SettingsEditor;
  editorSection: string | null;
}>) {
  const provider = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  if (editor.workspace === undefined) return <ProviderEditorLoading provider={editor.type} section={editorSection} />;
  if (editor.workspace === null) {
    return (
      <Card>
        <CardContent>
          <output className="text-sm text-[#50676b]">
            {provider("accessDeniedDescription")}
          </output>
        </CardContent>
      </Card>
    );
  }
  if (editor.type === "professional") {
    return (
      <ProfessionalProfileEditor
        key={editor.workspace.managed._id}
        locale={locale}
        section={
          resolveProviderEditorSection("professional", editorSection) ??
          "profile"
        }
        workspace={editor.workspace}
      />
    );
  }
  return (
    <CompanyProfileEditor
      key={editor.workspace.managed._id}
      locale={locale}
      section={
        resolveProviderEditorSection("company", editorSection) ?? "profile"
      }
      workspace={editor.workspace}
    />
  );
}

export function PersonalAccountSettings({ currentUser }: Readonly<{
  currentUser: AccountWorkspaceData["currentUser"];
}>) {
  const t = useTranslations("account");
  const auth = useTranslations("auth");
  const team = useTranslations("adminTeam");
  const provider = useTranslations("provider");
  const updatePreferences = useMutation(api.users.mutations.updateMyPreferences);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const saving = useRef(false);
  const id = useId();

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const preferredLocale = String(data.get("preferredLocale"));
    const displayName = String(data.get("displayName")).trim();
    if (!displayName) {
      setError(t("invalidName"));
      setStatus("error");
      return;
    }
    if (!isSupportedLocale(preferredLocale)) {
      setError(t("invalidLanguage"));
      setStatus("error");
      return;
    }
    saving.current = true;
    setStatus("saving");
    try {
      const updated = await updatePreferences({
        displayName,
        preferredLocale,
      });
      const nameInput = form.elements.namedItem("displayName");
      if (nameInput instanceof HTMLInputElement) nameInput.value = updated.displayName;
      setStatus("saved");
    } catch (caught) {
      setError(getConvexErrorCode(caught) === "INVALID_DISPLAY_NAME" ? t("invalidName") : t("saveError"));
      setStatus("error");
    } finally {
      saving.current = false;
    }
  }

  return (
    <section aria-label={t("accountSettings")} className="grid max-w-5xl items-start gap-4 min-[1200px]:grid-cols-[minmax(15rem,0.85fr)_minmax(0,1.6fr)]">
      <Card className="overflow-hidden" role="region" aria-labelledby={`${id}-identity`}>
        <CardHeader className="gap-4 bg-linear-to-br from-[#e7f5f1] to-[#f8faf8] pb-5">
          <span className="grid size-14 place-items-center rounded-2xl border border-[#b9ded7] bg-white text-[#09645f]">
            <UserRound aria-hidden="true" size={27} strokeWidth={1.7} />
          </span>
          <div className="grid min-w-0 justify-items-start gap-2">
            <CardTitle className="text-lg wrap-anywhere" id={`${id}-identity`}><bdi>{currentUser.displayName}</bdi></CardTitle>
            {currentUser.status === "active" && (
              <Badge className="border-[#b8ded1] bg-[#edf9f4] text-[#0f6b54]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {provider("accountReady")}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <dl className="min-w-0">
            <dt className="text-sm font-semibold text-[#29464b]">{auth("email")}</dt>
            <dd className="mt-1 text-sm text-[#50676b] wrap-anywhere"><bdi>{currentUser.email}</bdi></dd>
          </dl>
          <dl className="mt-4 min-w-0">
            <dt className="text-sm font-semibold text-[#29464b]">{team("accountReference")}</dt>
            <dd className="mt-1 text-sm text-[#50676b] wrap-anywhere"><code dir="ltr">{currentUser._id}</code></dd>
          </dl>
        </CardContent>
      </Card>

      <Card role="region" aria-labelledby={`${id}-preferences`}>
        <CardHeader className="sm:px-6 sm:pt-6">
          <CardTitle className="text-lg" id={`${id}-preferences`}>{t("preferences")}</CardTitle>
        </CardHeader>
        <form
          className="grid gap-5 px-5 pt-5 pb-5 sm:px-6 sm:pb-6"
          onSubmit={handleSave}
          onChange={() => { if (!saving.current) setStatus("idle"); }}
          aria-busy={status === "saving"}
        >
          <fieldset className="m-0 grid min-w-0 gap-5 border-0 p-0" disabled={status === "saving"}>
            <div className="grid min-w-0 gap-2">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-name`}>{auth("displayName")}</label>
              <input className={fieldClassName} id={`${id}-name`} name="displayName" autoComplete="name" defaultValue={currentUser.displayName} dir="auto" minLength={1} maxLength={100} required />
            </div>
            <div className="grid min-w-0 gap-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#29464b]" htmlFor={`${id}-locale`}>
                <Globe2 aria-hidden="true" className="text-[#09645f]" size={16} />
                {auth("preferredLocale")}
              </label>
              <select aria-describedby={`${id}-language-hint`} className={fieldClassName} id={`${id}-locale`} name="preferredLocale" defaultValue={currentUser.preferredLocale}>
                <option value="fr">{auth("localeFr")}</option>
                <option value="ar">{auth("localeAr")}</option>
                <option value="en">{auth("localeEn")}</option>
              </select>
              <p className="text-sm leading-6 text-[#50676b]" id={`${id}-language-hint`}>{t("languageHint")}</p>
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#dce6e3] pt-4">
            {status === "error" && <SettingsFeedback feedback={{ kind: "error", message: error }} />}
            <output className="me-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#09645f]">
              {status === "saved" && <><Check aria-hidden="true" size={16} />{t("saved")}</>}
            </output>
            <button className={`${primaryButtonClassName} w-full sm:w-auto`} disabled={status === "saving"} type="submit">
              {status === "saving" && <LoaderCircle aria-hidden="true" size={18} className="animate-spin motion-reduce:animate-none" />}
              {status === "saving" ? t("saving") : t("saveChanges")}
            </button>
          </div>
        </form>
      </Card>
    </section>
  );
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  buildAccountNavigation,
  getAccountEditorActivity,
  getProviderWorkspaceRoute,
  isAccountNavItemActive,
  providerActivityEntryHref,
  providerEditorHref,
  providerEditorSections,
  providerSectionLabelKey,
  providerWorkspaceSectionHref,
  resolveAdministrativeAccountRoute,
  resolveProviderEditorSection,
  resolveProviderWorkspaceSection,
  visibleProviderEditorSections,
} from "./account-navigation.ts";

const professional = {
  type: "professional" as const,
  membershipId: "m1",
  professionalId: "prof-1",
  slug: "dr-example",
  displayName: "Dr Example",
  profileStatus: "draft" as const,
  role: "owner",
};
const company = {
  type: "company" as const,
  membershipId: "m2",
  companyId: "comp-1",
  slug: "company-example",
  displayName: "Company Example",
  profileStatus: "published" as const,
  role: "manager",
};

describe("buildAccountNavigation", () => {
  it("keeps claims and discovery available and opens onboarding for an account without activities", () => {
    const model = buildAccountNavigation({
      activities: [],
    });

    assert.deepEqual(
      model.personal.map((item) => item.href),
      ["/espace/revendications"],
    );
    assert.equal(model.landingHref, "/espace/onboarding");
    assert.deepEqual(
      model.discover.map((item) => item.href),
      [
        "/professionnels-de-sante",
        "/entreprises",
        "/materiel-medical",
        "/services-a-domicile",
      ],
    );
    assert.equal(model.addActivityHref, "/espace/onboarding");
    assert.deepEqual(model.activities, []);
  });

  it("lists each provider membership once, without duplicates", () => {
    const photo = { url: "https://cdn.example.ma/dr.jpg", width: 240, height: 240 };
    const model = buildAccountNavigation({
      activities: [{ ...professional, profileImage: photo }, { ...company, profileImage: null }],
    });
    assert.deepEqual(
      model.activities.map((item) => [item.label, item.href]),
      [
        ["Dr Example", "/espace/professionnel/dr-example"],
        ["Company Example", "/espace/entreprise/company-example"],
      ],
    );
    assert.equal(
      new Set(model.activities.map((item) => item.key)).size,
      model.activities.length,
    );
    assert.equal(model.landingHref, "/espace/professionnel/dr-example");
    assert.deepEqual(
      model.activities.map((item) => ({
        entityId: item.entityId,
        profileStatus: item.profileStatus,
        profileImage: item.profileImage,
        role: item.role,
      })),
      [
        { entityId: "prof-1", profileStatus: "draft", profileImage: photo, role: "owner" },
        { entityId: "comp-1", profileStatus: "published", profileImage: undefined, role: "manager" },
      ],
    );
  });

  it("maps every account route to the Administrative Workspace for administrators", () => {
    assert.equal(resolveAdministrativeAccountRoute("/espace/compte"), "/espace/admin/compte");
    assert.equal(resolveAdministrativeAccountRoute("/espace/compte/"), "/espace/admin/compte");
    for (const path of ["/espace", "/espace/onboarding", "/espace/revendications", "/espace/entreprise/clinic/leads"]) {
      assert.equal(resolveAdministrativeAccountRoute(path), "/espace/admin");
    }
  });

  it("selects a manageable workspace and excludes staff-only memberships", () => {
    const model = buildAccountNavigation({
      activities: [{ ...company, role: "staff" }, professional],
    });
    assert.deepEqual(model.activities.map(({ key }) => key), [professional.membershipId]);
    assert.equal(model.landingHref, "/espace/professionnel/dr-example");
  });

  it("supports company workspaces and falls back to the profile for staff-only accounts", () => {
    const companyManager = buildAccountNavigation({ activities: [company] });
    assert.equal(companyManager.landingHref, "/espace/entreprise/company-example");
    const companyStaff = buildAccountNavigation({
      activities: [{ ...company, role: "staff" }],
    });
    assert.equal(companyStaff.landingHref, "/espace/compte");
  });

  it("opens the assigned inbox for Sales without exposing listing management", () => {
    const salesActivity = { ...company, role: "sales" };
    const model = buildAccountNavigation({ activities: [salesActivity] });
    const [activity] = model.activities;
    assert.ok(activity);
    assert.equal(activity.canManageListing, false);
    assert.equal(activity.canViewLeads, true);
    assert.equal(providerActivityEntryHref(activity), "/espace/entreprise/company-example/leads");
    assert.equal(model.landingHref, providerActivityEntryHref(activity));

    const withManageableListing = buildAccountNavigation({
      activities: [salesActivity, professional],
    });
    assert.equal(withManageableListing.landingHref, "/espace/professionnel/dr-example");
  });

  it("derives navigation capabilities from granular roles and custom permissions", () => {
    const secretary = buildAccountNavigation({
      activities: [{ ...professional, role: "secretary" }],
    });
    assert.equal(secretary.activities.length, 1);
    assert.equal(secretary.activities[0]?.canManageListing, false);
    assert.equal(secretary.activities[0]?.canViewLeads, true);
    assert.equal(secretary.activities[0]?.canViewTeam, true);
    assert.equal(secretary.landingHref, "/espace/professionnel/dr-example/leads");

    const editor = buildAccountNavigation({
      activities: [{ ...professional, role: "editor" }],
    });
    assert.equal(editor.activities[0]?.canManageListing, true);
    assert.equal(editor.activities[0]?.canEditListing, true);
    assert.equal(editor.activities[0]?.canViewLeads, false);
    assert.equal(editor.activities[0]?.canViewTeam, false);
    assert.equal(editor.landingHref, "/espace/professionnel/dr-example");

    const customStaff = buildAccountNavigation({
      activities: [{ ...company, role: "staff", permissions: ["team.view"] }],
    });
    assert.equal(customStaff.activities.length, 1);
    assert.equal(customStaff.activities[0]?.canManageListing, false);
    assert.equal(customStaff.activities[0]?.canViewLeads, false);
    assert.equal(customStaff.activities[0]?.canViewTeam, true);
    assert.equal(customStaff.landingHref, "/espace/entreprise/company-example/members");
  });
});

describe("activity navigation", () => {
  it("keeps the activity selected on its Leads routes", () => {
    assert.deepEqual(getProviderWorkspaceRoute("/espace/entreprise/clinic/leads/inquiry-1"), {
      type: "company",
      slug: "clinic",
      href: "/espace/entreprise/clinic",
    });
    assert.equal(getProviderWorkspaceRoute("/espace/compte"), undefined);
    assert.equal(getProviderWorkspaceRoute("/espace/admin/professionnels/clinic"), undefined);
    assert.deepEqual(getProviderWorkspaceRoute("/espace/entreprise/clinic/members"), {
      type: "company",
      slug: "clinic",
      href: "/espace/entreprise/clinic",
    });
  });

  it("resolves a section for the selected type and falls back to overview", () => {
    const link = providerWorkspaceSectionHref("/espace/professionnel/dr-example", "languages");
    assert.equal(resolveProviderWorkspaceSection("professional", link.query.section), "languages");
    assert.equal(resolveProviderWorkspaceSection("company", link.query.section), "overview");
    assert.equal(resolveProviderWorkspaceSection("company", "verification"), "verification");
  });

  it("keeps professional editing inside the professional workspace and preserves legacy account links", () => {
    const section = resolveProviderEditorSection("professional", "profession");
    assert.equal(section, "profession");
    assert.deepEqual(providerEditorHref("professional", "dr-example", section), {
      pathname: "/espace/professionnel/dr-example",
      query: { section: "profession" },
    });
    assert.deepEqual(providerEditorHref("professional", "dr-example"), {
      pathname: "/espace/professionnel/dr-example",
      query: { section: "profile" },
    });
    assert.deepEqual(
      getAccountEditorActivity(
        new URLSearchParams({ professional: "dr-example", section: "profile" }),
      ),
      {
        type: "professional",
        slug: "dr-example",
        href: "/espace/professionnel/dr-example",
      },
    );
    assert.equal(resolveProviderEditorSection("professional", "verification"), undefined);
    assert.equal(resolveProviderEditorSection("professional", "branches"), undefined);
  });

  it("keeps company editing inside the company workspace and preserves legacy account links", () => {
    const section = resolveProviderEditorSection("company", "equipment");
    assert.equal(section, "equipment");
    const link = providerEditorHref("company", "company-example", section);
    assert.deepEqual(link, {
      pathname: "/espace/entreprise/company-example",
      query: { section: "equipment" },
    });
    assert.equal(resolveProviderWorkspaceSection("company", link.query.section ?? null), "equipment");
    assert.deepEqual(providerEditorHref("company", "company-example").query, { section: "profile" });
    assert.deepEqual(
      getAccountEditorActivity(
        new URLSearchParams({ company: "company-example", section: "equipment" }),
      ),
      {
        type: "company",
        slug: "company-example",
        href: "/espace/entreprise/company-example",
      },
    );
    assert.equal(resolveProviderEditorSection("company", "profession"), undefined);
  });

  it("lists the editor sections each member may open, for both activity types", () => {
    for (const type of ["professional", "company"] as const) {
      // Equipment has its own sidebar entry.
      const all = providerEditorSections[type].filter((section) => section !== "equipment");
      const visible = (canEditListing: boolean, canManageAffiliations: boolean) =>
        visibleProviderEditorSections({ type, canEditListing, canManageAffiliations });
      assert.deepEqual(visible(true, true), all);
      assert.deepEqual(visible(true, false), all.filter((section) => section !== "affiliations"));
      assert.deepEqual(visible(false, true), ["affiliations"]);
      assert.deepEqual(visible(false, false), []);
    }
  });

  it("words the profile and practical sections for each activity type", () => {
    assert.equal(providerSectionLabelKey("company", "profile"), "nav.companyProfile");
    assert.equal(providerSectionLabelKey("company", "practical"), "nav.companyPractical");
    assert.equal(providerSectionLabelKey("company", "equipment"), "nav.equipment");
    assert.equal(providerSectionLabelKey("professional", "profile"), "nav.profile");
  });
});

describe("isAccountNavItemActive", () => {
  it("matches Overview only on the exact path", () => {
    assert.equal(
      isAccountNavItemActive("/espace", { href: "/espace", exact: true }),
      true,
    );
    assert.equal(
      isAccountNavItemActive("/espace/compte", {
        href: "/espace",
        exact: true,
      }),
      false,
    );
  });

  it("matches account settings and claims routes", () => {
    assert.equal(
      isAccountNavItemActive("/espace/compte", { href: "/espace/compte" }),
      true,
    );
    assert.equal(
      isAccountNavItemActive("/espace/revendications", {
        href: "/espace/revendications",
      }),
      true,
    );
    // Nested sub-paths still match a non-exact item.
    assert.equal(
      isAccountNavItemActive("/espace/admin/verification", {
        href: "/espace/admin",
      }),
      true,
    );
  });
});

describe("sidebar copy", () => {
  const messages = (locale: "fr" | "ar" | "en") =>
    JSON.parse(
      readFileSync(
        new URL(`../messages/${locale}.json`, import.meta.url),
        "utf8",
      ),
    ) as {
      provider: Record<string, string> & {
        nav: Record<string, string>;
      };
      workspace: {
        admin: {
          sections: Record<string, string>;
        };
      };
    };
  const provider = (locale: "fr" | "ar" | "en") => messages(locale).provider;

  it("provides sidebar copy in EN, FR and AR", () => {
    const keys = [
      "overview",
      "myClaims",
      "myActivities",
      "filterActivities",
      "clearActivityFilter",
      "noMatchingActivities",
      "professionalProfiles",
      "companyProfiles",
      "navPersonal",
      "navDiscover",
      "quickAccess",
      "findProfessional",
      "findCompany",
      "openDashboardMenu",
      "openSidebar",
      "closeSidebar",
      "accountOverview",
      "selectActivity",
      "editActivityProfile",
    ] as const;
    for (const locale of ["fr", "ar", "en"] as const) {
      const copy = provider(locale);
      for (const key of keys) {
        assert.equal(typeof copy[key], "string", `${locale}.provider.${key}`);
        assert.ok((copy[key] ?? "").trim().length > 0);
      }
      assert.ok(copy.nav.listingDetails?.trim());
    }
  });

  it("keeps sidebar copy genuinely localized", () => {
    const fr = provider("fr");
    const ar = provider("ar");
    const en = provider("en");
    assert.notEqual(en.overview, fr.overview);
    assert.notEqual(ar.overview, fr.overview);
    assert.notEqual(en.myClaims, fr.myClaims);
    assert.notEqual(en.myActivities, fr.myActivities);
    assert.notEqual(ar.myActivities, fr.myActivities);
    assert.notEqual(en.openSidebar, fr.openSidebar);
    assert.notEqual(ar.openSidebar, fr.openSidebar);
    assert.notEqual(en.closeSidebar, fr.closeSidebar);
    assert.notEqual(ar.closeSidebar, fr.closeSidebar);
    assert.notEqual(en.nav.listingDetails, fr.nav.listingDetails);
    assert.notEqual(ar.nav.listingDetails, fr.nav.listingDetails);
  });

  it("provides labels for active Administration modules in EN, FR and AR", () => {
    for (const locale of ["fr", "ar", "en"] as const) {
      const { sections } = messages(locale).workspace.admin;
      for (const moduleKey of ["professionals", "claims", "verification"]) {
        assert.ok(sections[moduleKey]?.trim());
      }
    }
  });
});

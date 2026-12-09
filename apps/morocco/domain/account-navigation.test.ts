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
  providerWorkspaceSectionHref,
  resolveProviderEditorSection,
  resolveProviderWorkspaceSection,
} from "./account-navigation.ts";

const professional = {
  type: "professional" as const,
  membershipId: "m1",
  slug: "dr-example",
  displayName: "Dr Example",
  role: "owner",
};
const company = {
  type: "company" as const,
  membershipId: "m2",
  slug: "company-example",
  displayName: "Company Example",
  role: "manager",
};

describe("buildAccountNavigation", () => {
  it("keeps claims and discovery available and opens the profile for an account without activities", () => {
    const model = buildAccountNavigation({
      activities: [],
      hasAdminAccess: false,
    });

    assert.deepEqual(
      model.personal.map((item) => item.href),
      ["/espace/revendications"],
    );
    assert.equal(model.landingHref, "/espace/compte");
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
    assert.equal(model.showAdministration, false);
  });

  it("lists each provider membership once, without duplicates", () => {
    const model = buildAccountNavigation({
      activities: [professional, company],
      hasAdminAccess: false,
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
    assert.equal(model.showAdministration, false);
  });

  it("exposes Administration only when authorized", () => {
    assert.equal(
      buildAccountNavigation({ activities: [], hasAdminAccess: true })
        .showAdministration,
      true,
    );
    assert.equal(
      buildAccountNavigation({
        activities: [professional],
        hasAdminAccess: true,
      }).administrationHref,
      "/espace/admin",
    );
  });

  it("selects a manageable workspace and excludes staff-only memberships", () => {
    const model = buildAccountNavigation({
      activities: [{ ...company, role: "staff" }, professional],
      hasAdminAccess: false,
    });
    assert.deepEqual(model.activities.map(({ key }) => key), [professional.membershipId]);
    assert.equal(model.landingHref, "/espace/professionnel/dr-example");
  });

  it("supports company workspaces and falls back to the profile for staff-only accounts", () => {
    const companyManager = buildAccountNavigation({ activities: [company], hasAdminAccess: false });
    assert.equal(companyManager.landingHref, "/espace/entreprise/company-example");
    const companyStaff = buildAccountNavigation({
      activities: [{ ...company, role: "staff" }],
      hasAdminAccess: false,
    });
    assert.equal(companyStaff.landingHref, "/espace/compte");
  });

  it("opens the assigned inbox for Sales without exposing listing management", () => {
    const salesActivity = { ...company, role: "sales" };
    const model = buildAccountNavigation({ activities: [salesActivity], hasAdminAccess: false });
    const [activity] = model.activities;
    assert.ok(activity);
    assert.equal(activity.canManageListing, false);
    assert.equal(activity.canViewLeads, true);
    assert.equal(providerActivityEntryHref(activity), "/espace/entreprise/company-example/leads");
    assert.equal(model.landingHref, providerActivityEntryHref(activity));

    const withManageableListing = buildAccountNavigation({
      activities: [salesActivity, professional],
      hasAdminAccess: false,
    });
    assert.equal(withManageableListing.landingHref, "/espace/professionnel/dr-example");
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

  it("opens professional editing on the account page and keeps verification on its own view", () => {
    const section = resolveProviderEditorSection("professional", "profession");
    assert.equal(section, "profession");
    assert.deepEqual(providerEditorHref("professional", "dr-example", section), {
      pathname: "/espace/compte",
      query: { professional: "dr-example", section: "profession" },
    });
    assert.equal(resolveProviderEditorSection("professional", "verification"), undefined);
    assert.equal(resolveProviderEditorSection("professional", "branches"), undefined);
  });

  it("preserves the company and selected tab in the account editor URL", () => {
    const section = resolveProviderEditorSection("company", "equipment");
    assert.equal(section, "equipment");
    const link = providerEditorHref("company", "company-example", section);
    assert.deepEqual(link, {
      pathname: "/espace/compte",
      query: { company: "company-example", section: "equipment" },
    });
    assert.deepEqual(getAccountEditorActivity(new URLSearchParams(link.query)), {
      type: "company",
      slug: "company-example",
      href: "/espace/entreprise/company-example",
    });
    assert.equal(resolveProviderEditorSection("company", "profession"), undefined);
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
      provider: Record<string, string>;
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
      "navPersonal",
      "navDiscover",
      "quickAccess",
      "findProfessional",
      "findCompany",
      "openDashboardMenu",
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

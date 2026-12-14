import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { getLocaleDirection, publishedLocales } from "../i18n/locales.ts";
import {
  isWorkspacePathname,
  pathnames,
  shouldOmitPublicAlternateLinks,
} from "../routing/pathnames.ts";
import {
  deriveAccountActivityContext,
  deriveAccountDashboard,
  deriveAccountNavigationVisibility,
  deriveWorkspaceVisibility,
} from "./account-activity.ts";
import { providerEditorHref } from "./account-navigation.ts";

describe("deriveAccountActivityContext", () => {
  it("treats zero memberships as a valid no-activity account", () => {
    assert.deepEqual(deriveAccountActivityContext([]), {
      state: "none",
      professionalCount: 0,
      companyCount: 0,
      providerActivityCount: 0,
      hasProfessionalActivities: false,
      hasCompanyActivities: false,
    });
  });

  it("derives single and mixed activity states without an account role", () => {
    assert.equal(
      deriveAccountActivityContext([{ type: "professional" }]).state,
      "single",
    );
    assert.deepEqual(
      deriveAccountActivityContext([
        { type: "professional" },
        { type: "company" },
        { type: "company" },
      ]),
      {
        state: "multiple",
        professionalCount: 1,
        companyCount: 2,
        providerActivityCount: 3,
        hasProfessionalActivities: true,
        hasCompanyActivities: true,
      },
    );
  });
});

describe("deriveWorkspaceVisibility", () => {
  it("keeps the provider onboarding visible beneath an admin entry point", () => {
    assert.deepEqual(
      deriveWorkspaceVisibility({
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      {
        showAdministration: true,
        showProviderOnboarding: true,
        showProviderActivities: false,
      },
    );
  });

  it("keeps provider activities visible for mixed admin/provider accounts", () => {
    assert.deepEqual(
      deriveWorkspaceVisibility({
        hasAdminAccess: true,
        providerActivityCount: 2,
      }),
      {
        showAdministration: true,
        showProviderOnboarding: false,
        showProviderActivities: true,
      },
    );
  });

  it("does not expose administration to visitors or provider-only accounts", () => {
    assert.equal(
      deriveWorkspaceVisibility({
        hasAdminAccess: false,
        providerActivityCount: 0,
      }).showAdministration,
      false,
    );
    assert.equal(
      deriveWorkspaceVisibility({
        hasAdminAccess: false,
        providerActivityCount: 1,
      }).showAdministration,
      false,
    );
  });
});

describe("deriveAccountDashboard", () => {
  it("treats an Authenticated Visitor (zero everything) as a complete account", () => {
    // Test matrix 1,4,5,6,7,8: no admin card, no activities, add CTAs available.
    assert.deepEqual(
      deriveAccountDashboard({
        hasAdminAccess: false,
        providerActivityCount: 0,
      }),
      {
        showAdministration: false,
        hasActivities: false,
        addActivityVariant: "first",
      },
    );
  });

  it("shows activities without an admin card for a provider-only account", () => {
    // Test matrix 9,11: provider member, account is not globally an admin.
    assert.deepEqual(
      deriveAccountDashboard({
        hasAdminAccess: false,
        providerActivityCount: 2,
      }),
      {
        showAdministration: false,
        hasActivities: true,
        addActivityVariant: "additional",
      },
    );
  });

  it("surfaces administration only for authorized accounts", () => {
    // Test matrix 14,15,16.
    assert.equal(
      deriveAccountDashboard({ hasAdminAccess: true, providerActivityCount: 0 })
        .showAdministration,
      true,
    );
    assert.equal(
      deriveAccountDashboard({ hasAdminAccess: true, providerActivityCount: 3 })
        .hasActivities,
      true,
    );
  });
});

describe("account dashboard copy", () => {
  const provider = (locale: "fr" | "ar" | "en") =>
    (
      JSON.parse(
        readFileSync(
          new URL(`../messages/${locale}.json`, import.meta.url),
          "utf8",
        ),
      ) as { provider: Record<string, string> }
    ).provider;

  it("provides a legitimate account-ready state in EN, FR and AR", () => {
    // Test matrix 24,25,26.
    const keys = [
      "accountSectionEyebrow",
      "accountReady",
      "accountReadyLead",
      "accountSettings",
      "activitiesEmptyLead",
      "activitiesOptional",
      "addProfessionalActivity",
      "addCompanyActivity",
      "alreadyListed",
    ] as const;
    for (const locale of ["fr", "ar", "en"] as const) {
      const copy = provider(locale);
      for (const key of keys) {
        assert.equal(typeof copy[key], "string", `${locale}.provider.${key}`);
        assert.ok((copy[key] ?? "").trim().length > 0);
      }
    }
  });

  it("does not imply that adding an activity is required", () => {
    const en = provider("en");
    // The visitor lead must not reuse the old "you haven't added an activity" framing.
    assert.notEqual(en.accountReadyLead, en.emptyLead);
    assert.match(en.activitiesOptional, /optional/i);
  });

  it("keeps EN/FR/AR genuinely localized", () => {
    const fr = provider("fr");
    const ar = provider("ar");
    const en = provider("en");
    assert.notEqual(en.accountReady, fr.accountReady);
    assert.notEqual(ar.accountReady, fr.accountReady);
    assert.notEqual(en.activitiesEmptyLead, fr.activitiesEmptyLead);
  });
});

describe("account settings copy and routing", () => {
  const messages = (locale: "fr" | "ar" | "en") =>
    JSON.parse(
      readFileSync(
        new URL(`../messages/${locale}.json`, import.meta.url),
        "utf8",
      ),
    ) as {
      navigation: { accountSettings: string };
      account: {
        metaTitle: string;
        title: string;
        preferences: string;
        backToWorkspace: string;
      };
    };

  it("keeps the account settings route private and outside public alternates", () => {
    // Private route: reachable under /espace, never a public sitemap/hreflang landing.
    assert.equal(pathnames.workspaceAccount, "/espace/compte");
    assert.equal(isWorkspacePathname(pathnames.workspaceAccount), true);
    assert.equal(
      shouldOmitPublicAlternateLinks(`/en${pathnames.workspaceAccount}`),
      true,
    );
  });

  it("keeps both listing editors on private workspace routes", () => {
    for (const type of ["professional", "company"] as const) {
      const { pathname } = providerEditorHref(type, "example");
      assert.equal(isWorkspacePathname(pathname), true);
      assert.equal(shouldOmitPublicAlternateLinks(`/en${pathname}`), true);
    }
  });

  it("provides account settings copy in EN, FR and AR", () => {
    for (const locale of ["fr", "ar", "en"] as const) {
      const m = messages(locale);
      for (const value of [
        m.navigation.accountSettings,
        m.account.metaTitle,
        m.account.title,
        m.account.preferences,
        m.account.backToWorkspace,
      ]) {
        assert.equal(typeof value, "string");
        assert.ok(value.trim().length > 0);
      }
    }
  });

  it("keeps account copy genuinely localized", () => {
    const fr = messages("fr");
    const ar = messages("ar");
    const en = messages("en");
    assert.notEqual(en.account.title, fr.account.title);
    assert.notEqual(ar.account.title, fr.account.title);
    assert.notEqual(
      en.navigation.accountSettings,
      fr.navigation.accountSettings,
    );
  });
});

describe("deriveAccountNavigationVisibility", () => {
  it("always exposes the workspace and sign-out actions", () => {
    for (const hasAdminAccess of [false, true]) {
      const visibility = deriveAccountNavigationVisibility(hasAdminAccess);
      assert.equal(visibility.showWorkspace, true);
      assert.equal(visibility.showSignOut, true);
    }
  });

  it("exposes administration only when the server-derived capability allows it", () => {
    assert.equal(
      deriveAccountNavigationVisibility(false).showAdministration,
      false,
    );
    assert.equal(
      deriveAccountNavigationVisibility(true).showAdministration,
      true,
    );
  });
});

describe("localized administration discovery", () => {
  it("keeps Administration copy and localized Admin links in FR, AR, and EN", () => {
    const fr = JSON.parse(
      readFileSync(new URL("../messages/fr.json", import.meta.url), "utf8"),
    ) as {
      navigation: {
        myWorkspace: string;
        administration: string;
        signOut: string;
      };
      provider: {
        administrationTitle: string;
        openAdministration: string;
        adminEmptyLead: string;
      };
    };
    const ar = JSON.parse(
      readFileSync(new URL("../messages/ar.json", import.meta.url), "utf8"),
    ) as typeof fr;
    const en = JSON.parse(
      readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"),
    ) as typeof fr;

    assert.equal(fr.navigation.myWorkspace, "Mon espace");
    assert.equal(fr.navigation.administration, "Administration");
    assert.equal(fr.navigation.signOut, "Se déconnecter");
    assert.equal(fr.provider.openAdministration, "Ouvrir l’administration");
    assert.equal(en.provider.openAdministration, "Open administration");
    assert.notEqual(
      ar.provider.administrationTitle,
      fr.provider.administrationTitle,
    );
    assert.notEqual(ar.provider.adminEmptyLead, fr.provider.adminEmptyLead);
    assert.notEqual(en.provider.adminEmptyLead, fr.provider.adminEmptyLead);
    assert.equal(getLocaleDirection("ar"), "rtl");

    for (const locale of publishedLocales) {
      assert.equal(
        `/${locale}${pathnames.workspace.admin}`,
        `/${locale}/espace/admin`,
      );
    }
  });
});

describe("professional overview copy and pluralization", () => {
  const providerMessages = (locale: "fr" | "ar" | "en") =>
    (
      JSON.parse(
        readFileSync(
          new URL(`../messages/${locale}.json`, import.meta.url),
          "utf8",
        ),
      ) as {
        provider: {
          listingOverview: Record<string, string>;
          professionalOverview: Record<string, string>;
        };
      }
    ).provider;

  it("provides ICU pluralized leadsReceived and overview helper copy in FR, AR, and EN", () => {
    const fr = providerMessages("fr");
    const ar = providerMessages("ar");
    const en = providerMessages("en");

    for (const [locale, copy] of [
      ["fr", fr],
      ["ar", ar],
      ["en", en],
    ] as const) {
      assert.match(copy.listingOverview.leadsReceived ?? "", /\{count, plural,/, `${locale} leadsReceived`);
      for (const key of [
        "leadsReceivedLabel",
        "noNewLeads",
        "verificationManagerNote",
        "leadsPendingPublicationTitle",
        "leadsPendingPublication",
      ]) {
        assert.ok(copy.listingOverview[key]?.trim(), `${locale}.provider.listingOverview.${key}`);
      }
      assert.ok(copy.professionalOverview.practicalSummary?.trim(), `${locale}.provider.professionalOverview.practicalSummary`);
    }

    assert.notEqual(en.listingOverview.noNewLeads, fr.listingOverview.noNewLeads);
    assert.notEqual(ar.listingOverview.noNewLeads, fr.listingOverview.noNewLeads);
    assert.notEqual(en.listingOverview.verificationManagerNote, fr.listingOverview.verificationManagerNote);
    assert.notEqual(en.professionalOverview.practicalSummary, fr.professionalOverview.practicalSummary);
  });
});

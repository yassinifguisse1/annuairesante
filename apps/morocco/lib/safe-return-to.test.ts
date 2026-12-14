import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildAddActivityHref,
  buildSignInHref,
  classifyPostLoginReturnTo,
  getAutomaticReturnTo,
  resolveAppLocaleFromPath,
  resolveAuthRouteIntent,
  resolveAuthenticatedDestination,
  resolveDefaultAuthenticatedDestination,
  sanitizeReturnTo,
  shouldCaptureAutomaticReturnTo,
  toLocaleRelativePath,
} from "./safe-return-to.ts";

describe("sanitizeReturnTo", () => {
  it("accepts internal locale paths", () => {
    assert.equal(
      sanitizeReturnTo("/fr/espace/onboarding", "fr"),
      "/fr/espace/onboarding",
    );
    assert.equal(
      sanitizeReturnTo("/ar/espace/professionnel/ahmed-benali", "ar"),
      "/ar/espace/professionnel/ahmed-benali",
    );
  });

  it("uses the localized workspace as the normal account fallback", () => {
    assert.equal(sanitizeReturnTo(undefined, "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo(null, "ar"), "/ar/espace");
    assert.equal(sanitizeReturnTo("", "en"), "/en/espace");
  });

  it("rejects open redirects", () => {
    assert.equal(sanitizeReturnTo("https://evil.example", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("//evil.example", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("javascript:alert(1)", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("/en/espace", "fr"), "/en/espace");
    assert.equal(sanitizeReturnTo("/not-a-locale/espace", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("/fr/../../../evil", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("/fr/%2e%2e/evil", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("/fr/%252e%252e/evil", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("/fr/espace\\evil", "fr"), "/fr/espace");
    assert.equal(sanitizeReturnTo("%E0%A4%A", "fr"), "/fr/espace");
  });

  it("does not capture private Provider or Admin paths as automatic returnTo", () => {
    assert.equal(
      shouldCaptureAutomaticReturnTo("/en/espace/entreprise/test-company"),
      false,
    );
    assert.equal(
      shouldCaptureAutomaticReturnTo(
        "/en/espace/professionnel/dr-unclaimed-claims-test",
      ),
      false,
    );
    assert.equal(
      shouldCaptureAutomaticReturnTo("/fr/espace/admin/verification"),
      false,
    );
    assert.equal(shouldCaptureAutomaticReturnTo("/ar/espace/admin"), false);
  });

  it("captures generic workspace and public paths as automatic returnTo", () => {
    assert.equal(shouldCaptureAutomaticReturnTo("/en/espace"), true);
    assert.equal(shouldCaptureAutomaticReturnTo("/fr/espace/onboarding"), true);
    assert.equal(
      shouldCaptureAutomaticReturnTo("/ar/espace/revendications"),
      true,
    );
    assert.equal(
      shouldCaptureAutomaticReturnTo(
        "/en/professionnel/dr-unclaimed-claims-test",
      ),
      true,
    );
  });

  it("preserves only the selected provider and its settings section for sign-in", () => {
    const pathname = "/fr/espace/compte";
    const params = new URLSearchParams("company=clinic-atlas&section=equipment&tab=other");
    const returnTo = getAutomaticReturnTo(pathname, params);

    assert.equal(returnTo, "/fr/espace/compte?company=clinic-atlas&section=equipment");
    assert.deepEqual(classifyPostLoginReturnTo(returnTo), {
      kind: "company",
      slug: "clinic-atlas",
      path: "/fr/espace/compte?company=clinic-atlas&section=equipment",
    });
    assert.equal(
      getAutomaticReturnTo(pathname, new URLSearchParams("professional=dr-atlas&section=equipment")),
      "/fr/espace/compte?professional=dr-atlas&section=profile",
    );
  });

  it("omits provider bookmark parameters after explicit sign-out", () => {
    const path = "/en/espace/compte";
    const params = new URLSearchParams("company=clinic-atlas&section=equipment");
    const returnTo = getAutomaticReturnTo(path, params, {
      afterExplicitSignOut: true,
    });

    assert.equal(returnTo, undefined);
    assert.equal(
      buildSignInHref({ locale: "en", ...(returnTo ? { returnTo } : {}) }),
      "/connexion",
    );
    assert.equal(
      getAutomaticReturnTo(path, params),
      `${path}?company=clinic-atlas&section=equipment`,
    );
  });

  it("drops ambiguous or invalid automatic provider settings destinations", () => {
    const pathname = "/en/espace/compte";
    for (const query of [
      "company=first-clinic&company=second-clinic",
      "company=clinic-atlas&professional=dr-atlas",
      "company=other%2Fclinic",
    ]) {
      assert.equal(getAutomaticReturnTo(pathname, new URLSearchParams(query)), pathname);
      assert.equal(classifyPostLoginReturnTo(`${pathname}?${query}`).kind, "unsafe");
    }
  });

  it("builds a sign-in href without leftover private destination state", () => {
    assert.equal(buildSignInHref({ locale: "en" }), "/connexion");
    assert.equal(
      classifyPostLoginReturnTo("/en/espace/entreprise/test-company").kind,
      "company",
    );
  });

  it("keeps add-activity intent distinct for signed-out and signed-in users", () => {
    assert.equal(
      buildAddActivityHref({ locale: "fr", isAuthenticated: false }),
      "/connexion?mode=register&returnTo=%2Ffr%2Fespace%2Fonboarding",
    );
    assert.equal(
      buildAddActivityHref({ locale: "fr", isAuthenticated: true }),
      "/espace/onboarding",
    );
  });
});

describe("authenticated destination resolution", () => {
  it("uses Administration for accounts with Admin access in each locale", () => {
    for (const locale of ["fr", "ar", "en"] as const) {
      assert.equal(
        resolveDefaultAuthenticatedDestination({ locale, hasAdminAccess: true }),
        `/${locale}/espace/admin`,
      );
      assert.equal(
        resolveDefaultAuthenticatedDestination({ locale, hasAdminAccess: false }),
        `/${locale}/espace`,
      );
    }
  });

  it("lets a valid explicit returnTo override the capability default", () => {
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "/en/espace/admin/revendications",
        hasAdminAccess: true,
      }),
      "/en/espace/admin/revendications",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "fr",
        requestedReturnTo: "/fr/espace/admin/professionnels",
        hasAdminAccess: true,
      }),
      "/fr/espace/admin/professionnels",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "ar",
        requestedReturnTo: "/ar/espace/admin/professionnels",
        hasAdminAccess: true,
      }),
      "/ar/espace/admin/professionnels",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "fr",
        requestedReturnTo: "/fr/espace/revendications?status=open#latest",
        hasAdminAccess: false,
      }),
      "/fr/espace/revendications?status=open#latest",
    );
  });

  it("keeps administrators inside the Administrative Workspace", () => {
    for (const [requestedReturnTo, expected] of [
      ["/fr/espace", "/fr/espace/admin"],
      ["/ar/espace/onboarding", "/ar/espace/admin"],
      ["/fr/espace/revendications?status=open", "/fr/espace/admin"],
      ["/en/espace/compte", "/en/espace/admin/compte"],
      ["/en/espace/professionnel/dr-mixed", "/en/espace/admin"],
      ["/en/espace/compte?company=atlas&section=equipment", "/en/espace/admin"],
      ["/en/espace/admin/leads", "/en/espace/admin/leads"],
      ["/en/professionnel/dr-mixed", "/en/professionnel/dr-mixed"],
    ] as const) {
      assert.equal(
        resolveAuthenticatedDestination({ locale: "en", requestedReturnTo, hasAdminAccess: true }),
        expected,
      );
    }
  });

  it("falls back by capability when returnTo is external or malformed", () => {
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "https://evil.example/phish",
        hasAdminAccess: true,
      }),
      "/en/espace/admin",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "/en/../../outside",
        hasAdminAccess: false,
      }),
      "/en/espace",
    );
  });

  it("holds during sign-out and never redirects", () => {
    // Regression: no wrong-workspace flash while the session is destroyed.
    assert.deepEqual(
      resolveAuthRouteIntent({
        requestedReturnTo: "/en/espace/entreprise/test-company",
        isSigningOut: true,
      }),
      { kind: "wait" },
    );
  });

  it("resolves the authorized destination from the sign-in page", () => {
    assert.deepEqual(
      resolveAuthRouteIntent({
        requestedReturnTo: null,
        isSigningOut: false,
      }),
      { kind: "resolve", requestedReturnTo: null },
    );
    assert.deepEqual(
      resolveAuthRouteIntent({
        requestedReturnTo: "/fr/espace/admin",
        isSigningOut: false,
      }),
      { kind: "resolve", requestedReturnTo: "/fr/espace/admin" },
    );
  });

  it("never treats /connexion as a post-auth destination (no redirect loop)", () => {
    const intent = resolveAuthRouteIntent({
      requestedReturnTo: "/en/connexion?returnTo=/en/connexion",
      isSigningOut: false,
    });
    assert.deepEqual(intent, { kind: "resolve", requestedReturnTo: null });
  });

  it("preserves a safe explicit destination's locale", () => {
    const destination = resolveAuthenticatedDestination({
      locale: "fr",
      requestedReturnTo: "/en/espace/admin",
      hasAdminAccess: true,
    });
    const destinationLocale = resolveAppLocaleFromPath(destination);

    assert.equal(destinationLocale, "en");
    assert.equal(
      toLocaleRelativePath(destination, destinationLocale),
      "/espace/admin",
    );
  });
});

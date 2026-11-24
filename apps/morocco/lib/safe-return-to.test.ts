import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildAddActivityHref,
  buildSignInHref,
  classifyPostLoginReturnTo,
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
  it("sends visitors and provider-only accounts to the workspace", () => {
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "fr",
        hasAdminAccess: false,
        providerActivityCount: 0,
      }),
      "/fr/espace",
    );
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "en",
        hasAdminAccess: false,
        providerActivityCount: 2,
      }),
      "/en/espace",
    );
  });

  it("sends an admin without provider activities to administration", () => {
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "ar",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/ar/espace/admin",
    );
  });

  it("sends an admin with a Professional activity to the combined workspace", () => {
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "fr",
        hasAdminAccess: true,
        providerActivityCount: 1,
      }),
      "/fr/espace",
    );
  });

  it("sends an admin with a Company activity to the combined workspace", () => {
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "en",
        hasAdminAccess: true,
        providerActivityCount: 1,
      }),
      "/en/espace",
    );
  });

  it("sends an admin with Professional and Company activities to the combined workspace", () => {
    assert.equal(
      resolveDefaultAuthenticatedDestination({
        locale: "ar",
        hasAdminAccess: true,
        providerActivityCount: 2,
      }),
      "/ar/espace",
    );
  });

  it("lets a valid explicit returnTo override the capability default", () => {
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "/en/espace/admin/revendications",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/en/espace/admin/revendications",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "fr",
        requestedReturnTo: "/fr/espace/admin/professionnels",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/fr/espace/admin/professionnels",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "ar",
        requestedReturnTo: "/ar/espace/admin/professionnels",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/ar/espace/admin/professionnels",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "fr",
        requestedReturnTo: "/fr/espace/revendications?status=open#latest",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/fr/espace/revendications?status=open#latest",
    );
  });

  it("falls back by capability when returnTo is external or malformed", () => {
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "https://evil.example/phish",
        hasAdminAccess: true,
        providerActivityCount: 0,
      }),
      "/en/espace/admin",
    );
    assert.equal(
      resolveAuthenticatedDestination({
        locale: "en",
        requestedReturnTo: "/en/../../outside",
        hasAdminAccess: false,
        providerActivityCount: 0,
      }),
      "/en/espace",
    );
  });

  it("holds during sign-out and never redirects", () => {
    // Regression: no wrong-workspace flash while the session is destroyed.
    assert.deepEqual(
      resolveAuthRouteIntent({
        justAuthenticated: true,
        requestedReturnTo: "/en/espace/entreprise/test-company",
        isSigningOut: true,
      }),
      { kind: "wait" },
    );
  });

  it("sends an already-authenticated manual /connexion visit to the workspace", () => {
    // Routing test 2: authed user opening /connexion goes to /espace.
    assert.deepEqual(
      resolveAuthRouteIntent({
        justAuthenticated: false,
        requestedReturnTo: null,
        isSigningOut: false,
      }),
      { kind: "workspace" },
    );
  });

  it("resolves the authorized destination after a fresh login", () => {
    assert.deepEqual(
      resolveAuthRouteIntent({
        justAuthenticated: true,
        requestedReturnTo: null,
        isSigningOut: false,
      }),
      { kind: "resolve", requestedReturnTo: null },
    );
    assert.deepEqual(
      resolveAuthRouteIntent({
        justAuthenticated: false,
        requestedReturnTo: "/fr/espace/admin",
        isSigningOut: false,
      }),
      { kind: "resolve", requestedReturnTo: "/fr/espace/admin" },
    );
  });

  it("never treats /connexion as a post-auth destination (no redirect loop)", () => {
    const intent = resolveAuthRouteIntent({
      justAuthenticated: true,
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
      providerActivityCount: 0,
    });
    const destinationLocale = resolveAppLocaleFromPath(destination);

    assert.equal(destinationLocale, "en");
    assert.equal(
      toLocaleRelativePath(destination, destinationLocale),
      "/espace/admin",
    );
  });
});

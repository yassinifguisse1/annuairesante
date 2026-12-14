import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isWorkspacePathname,
  pathnames,
  shouldOmitPublicAlternateLinks,
} from "./pathnames.ts";

describe("workspace pathnames", () => {
  it("keeps provider workspaces under /espace", () => {
    assert.equal(pathnames.workspaceHome, "/espace");
    assert.equal(pathnames.workspaceOnboarding, "/espace/onboarding");
    assert.equal(pathnames.workspaceClaims, "/espace/revendications");
    assert.equal(
      pathnames.workspaceAdminClaims,
      "/espace/admin/revendications",
    );
    assert.equal(
      pathnames.workspaceAdminVerification,
      "/espace/admin/verification",
    );
    assert.equal(
      pathnames.workspaceAdminProfessionals,
      "/espace/admin/professionnels",
    );
    assert.equal(
      pathnames.workspaceProfessional("ahmed-benali"),
      "/espace/professionnel/ahmed-benali",
    );
    assert.equal(
      pathnames.workspaceCompany("atlas-medical"),
      "/espace/entreprise/atlas-medical",
    );
    assert.equal(
      pathnames.workspaceCompanyMembers("atlas-medical"),
      "/espace/entreprise/atlas-medical/members",
    );
    assert.equal(
      pathnames.workspaceProfessionalMembers("ahmed-benali"),
      "/espace/professionnel/ahmed-benali/members",
    );
    assert.equal(
      pathnames.workspaceProfessionalLeads("ahmed-benali"),
      "/espace/professionnel/ahmed-benali/leads",
    );
    assert.equal(
      pathnames.workspaceProfessionalLead("ahmed-benali", "lead_1"),
      "/espace/professionnel/ahmed-benali/leads/lead_1",
    );
    assert.equal(
      pathnames.workspaceCompanyLeads("atlas-medical"),
      "/espace/entreprise/atlas-medical/leads",
    );
    assert.equal(
      pathnames.workspaceCompanyLead("atlas-medical", "lead_2"),
      "/espace/entreprise/atlas-medical/leads/lead_2",
    );
    assert.equal(pathnames.workspaceAccount, "/espace/compte");
    assert.equal(pathnames.workspace.admin, "/espace/admin");
    assert.equal(pathnames.workspace.claims, "/espace/revendications");
    assert.equal(
      pathnames.workspace.adminClaims,
      "/espace/admin/revendications",
    );
    assert.equal(
      pathnames.workspace.adminVerification,
      "/espace/admin/verification",
    );
  });

  it("nests Company Category landings under /entreprises, apart from profiles", () => {
    assert.equal(pathnames.companyCategory("soins-domicile"), "/entreprises/soins-domicile");
    assert.equal(
      pathnames.companyCategoryCity("soins-domicile", "rabat"),
      "/entreprises/soins-domicile/rabat",
    );
    assert.equal(pathnames.company("soins-domicile"), "/entreprise/soins-domicile");
    for (const path of [
      "/fr/entreprises/soins-domicile",
      "/ar/entreprises/soins-domicile/rabat",
      // "demande" is only a request form under a profile.
      "/en/entreprises/soins-domicile/demande",
    ]) {
      assert.equal(shouldOmitPublicAlternateLinks(path), false);
    }
  });

  it("recognizes workspace routes for chrome such as the public footer", () => {
    assert.equal(isWorkspacePathname("/espace"), true);
    assert.equal(isWorkspacePathname("/espace/onboarding"), true);
    assert.equal(isWorkspacePathname("/espace/compte"), true);
    assert.equal(isWorkspacePathname("/espace/revendications"), true);
    assert.equal(isWorkspacePathname("/espace/admin"), true);
    assert.equal(isWorkspacePathname("/espace/admin/revendications"), true);
    assert.equal(isWorkspacePathname("/espace/admin/verification"), true);
    assert.equal(
      isWorkspacePathname("/espace/professionnel/ahmed-benali/leads/lead_1"),
      true,
    );
    assert.equal(isWorkspacePathname("/connexion"), false);
    assert.equal(isWorkspacePathname("/entreprise/atlas-medical"), false);
  });

  it("omits public hreflang alternates for private workspace and sign-in routes", () => {
    assert.equal(
      shouldOmitPublicAlternateLinks("/fr/espace/revendications"),
      true,
    );
    assert.equal(
      shouldOmitPublicAlternateLinks("/ar/espace/admin/revendications"),
      true,
    );
    assert.equal(shouldOmitPublicAlternateLinks("/en/espace/compte"), true);
    assert.equal(shouldOmitPublicAlternateLinks("/en/connexion"), true);
    assert.equal(
      shouldOmitPublicAlternateLinks("/fr/professionnels-de-sante"),
      false,
    );
  });

  it("keeps the legal pages public, shared across locales, and with alternates", () => {
    assert.equal(pathnames.legalNotice, "/mentions-legales");
    assert.equal(pathnames.privacyNotice, "/confidentialite");
    assert.equal(pathnames.termsOfUse, "/conditions-utilisation");
    assert.equal(pathnames.cookiePolicy, "/cookies");
    for (const path of [
      pathnames.legalNotice,
      pathnames.privacyNotice,
      pathnames.termsOfUse,
      pathnames.cookiePolicy,
    ]) {
      assert.equal(isWorkspacePathname(path), false);
      for (const locale of ["fr", "ar", "en"]) {
        assert.equal(shouldOmitPublicAlternateLinks(`/${locale}${path}`), false);
      }
    }
  });

  it("opens a profession as a filter, not as a specialty page", () => {
    assert.equal(
      pathnames.profession("infirmier"),
      "/professionnels-de-sante?profession=infirmier",
    );
  });
});

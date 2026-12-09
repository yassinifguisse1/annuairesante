import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { getLocaleDirection, publishedLocales } from "../i18n/locales.ts";
import { isWorkspacePathname, pathnames } from "../routing/pathnames.ts";
import {
  canRevokeCurrentListingVerification,
  countListingRevokeControls,
  groupVerificationRequestsByListing,
  isCurrentVerificationRequest,
} from "./verification.ts";

const frMessages = JSON.parse(
  readFileSync(new URL("../messages/fr.json", import.meta.url), "utf8"),
) as {
  verification: {
    ownerOnly: string;
    listingStatusHelp: Record<string, string>;
    statusHelp: Record<string, string>;
    admin: {
      title: string;
      approve: string;
      reject: string;
      revoke: string;
      revokeCurrent: string;
      confirmRevocation: string;
      revoked: string;
      revokeDialogDescription: string;
      revocationReasonLabel: string;
      currentVerification: string;
      verificationHistory: string;
      currentlyActive: string;
      historicalApproval: string;
    };
  };
  provider: { nav: { verification: string } };
};
const arMessages = JSON.parse(
  readFileSync(new URL("../messages/ar.json", import.meta.url), "utf8"),
) as typeof frMessages;
const enMessages = JSON.parse(
  readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"),
) as typeof frMessages;

const LISTING_STATUSES = [
  "unverified",
  "identity_verified",
  "professional_verified",
  "company_verified",
] as const;
const REQUEST_STATUSES = [
  "draft",
  "pending_review",
  "needs_more_information",
  "approved",
  "rejected",
  "withdrawn",
] as const;

describe("Verification workspace routes and copy", () => {
  it("keeps provider and admin verification surfaces under /espace", () => {
    for (const locale of publishedLocales) {
      assert.equal(
        `/${locale}${pathnames.workspaceAdminVerification}`,
        `/${locale}/espace/admin/verification`,
      );
    }
    assert.equal(getLocaleDirection("ar"), "rtl");
    assert.equal(
      isWorkspacePathname(pathnames.workspaceAdminVerification),
      true,
    );
    assert.equal(
      pathnames.workspace.adminVerification,
      "/espace/admin/verification",
    );
  });

  it("explains listing and request statuses in FR, AR, and EN without French fallback", () => {
    assert.match(
      frMessages.verification.listingStatusHelp.identity_verified,
      /sans badge/,
    );
    assert.match(
      frMessages.verification.listingStatusHelp.professional_verified,
      /badge public/,
    );
    assert.equal(frMessages.provider.nav.verification, "Vérification");
    assert.ok(enMessages.verification.admin.approve);
    assert.ok(enMessages.verification.admin.reject);
    assert.equal(
      enMessages.verification.admin.revokeCurrent,
      "Revoke current verification",
    );
    assert.equal(
      frMessages.verification.admin.revokeCurrent,
      "Révoquer la vérification actuelle",
    );
    assert.equal(
      frMessages.verification.admin.currentVerification,
      "Vérification actuelle",
    );
    assert.equal(
      frMessages.verification.admin.verificationHistory,
      "Historique des vérifications",
    );
    assert.notEqual(
      arMessages.verification.admin.revokeCurrent,
      frMessages.verification.admin.revokeCurrent,
    );
    assert.notEqual(
      arMessages.verification.admin.currentVerification,
      enMessages.verification.admin.currentVerification,
    );
    assert.notEqual(arMessages.verification.admin.currentlyActive, "");
    assert.notEqual(
      arMessages.verification.admin.historicalApproval,
      frMessages.verification.admin.historicalApproval,
    );
    assert.equal(
      frMessages.verification.admin.revoke,
      "Révoquer la vérification",
    );
    assert.equal(
      frMessages.verification.admin.confirmRevocation,
      "Confirmer la révocation",
    );
    assert.equal(
      frMessages.verification.admin.revoked,
      "Vérification révoquée",
    );
    assert.match(
      frMessages.verification.admin.revokeDialogDescription,
      /historique/,
    );
    assert.notEqual(
      arMessages.verification.admin.revoke,
      frMessages.verification.admin.revoke,
    );
    assert.notEqual(
      arMessages.verification.admin.revoke,
      enMessages.verification.admin.revoke,
    );
    assert.notEqual(arMessages.verification.admin.revocationReasonLabel, "");
    assert.notEqual(
      arMessages.verification.admin.revokeDialogDescription,
      frMessages.verification.admin.revokeDialogDescription,
    );

    for (const status of LISTING_STATUSES) {
      assert.notEqual(arMessages.verification.listingStatusHelp[status], "");
      assert.notEqual(enMessages.verification.listingStatusHelp[status], "");
      assert.notEqual(
        arMessages.verification.listingStatusHelp[status],
        frMessages.verification.listingStatusHelp[status],
      );
      assert.notEqual(
        enMessages.verification.listingStatusHelp[status],
        frMessages.verification.listingStatusHelp[status],
      );
    }
    for (const status of REQUEST_STATUSES) {
      assert.notEqual(arMessages.verification.statusHelp[status], "");
      assert.notEqual(enMessages.verification.statusHelp[status], "");
      assert.notEqual(
        arMessages.verification.statusHelp[status],
        frMessages.verification.statusHelp[status],
      );
    }
    assert.notEqual(
      enMessages.verification.ownerOnly,
      frMessages.verification.ownerOnly,
    );
    assert.notEqual(
      arMessages.verification.admin.title,
      frMessages.verification.admin.title,
    );
  });

  it("places one revoke control on current listing status, not on historical approved requests", () => {
    assert.equal(
      canRevokeCurrentListingVerification("professional_verified"),
      true,
    );
    assert.equal(
      canRevokeCurrentListingVerification("identity_verified"),
      true,
    );
    assert.equal(canRevokeCurrentListingVerification("company_verified"), true);
    assert.equal(canRevokeCurrentListingVerification("unverified"), false);

    const professionalRows = [
      {
        type: "professional" as const,
        professionalId: "p1",
        requestId: "professional-approval",
        requestedLevel: "professional" as const,
        listingVerificationStatus: "identity_verified" as const,
      },
      {
        type: "professional" as const,
        professionalId: "p1",
        requestId: "identity-approval",
        requestedLevel: "identity" as const,
        listingVerificationStatus: "identity_verified" as const,
      },
    ];
    const professionalGroups =
      groupVerificationRequestsByListing(professionalRows);
    assert.equal(professionalGroups.length, 1);
    assert.equal(professionalGroups[0]?.rows.length, 2);
    assert.equal(
      countListingRevokeControls([
        { listingVerificationStatus: "identity_verified" },
      ]),
      1,
    );
    assert.equal(
      isCurrentVerificationRequest("identity", "identity_verified"),
      true,
    );
    assert.equal(
      isCurrentVerificationRequest("professional", "identity_verified"),
      false,
    );
    assert.equal(
      isCurrentVerificationRequest("professional", "professional_verified"),
      true,
    );
    assert.equal(isCurrentVerificationRequest("identity", "unverified"), false);

    const companyRows = [
      {
        type: "company" as const,
        companyId: "c1",
        requestId: "company-approval",
        requestedLevel: "company" as const,
        listingVerificationStatus: "identity_verified" as const,
      },
      {
        type: "company" as const,
        companyId: "c1",
        requestId: "company-identity",
        requestedLevel: "identity" as const,
        listingVerificationStatus: "identity_verified" as const,
      },
    ];
    assert.equal(groupVerificationRequestsByListing(companyRows).length, 1);
    assert.equal(
      countListingRevokeControls([
        { listingVerificationStatus: "company_verified" },
      ]),
      1,
    );
    assert.equal(
      countListingRevokeControls([{ listingVerificationStatus: "unverified" }]),
      0,
    );
    assert.equal(
      isCurrentVerificationRequest("company", "company_verified"),
      true,
    );
    assert.equal(
      isCurrentVerificationRequest("company", "identity_verified"),
      false,
    );
  });
});

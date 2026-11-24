import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { getLocaleDirection, publishedLocales } from "../i18n/locales.ts";
import { isWorkspacePathname, pathnames } from "../routing/pathnames.ts";

const frMessages = JSON.parse(
  readFileSync(new URL("../messages/fr.json", import.meta.url), "utf8"),
) as {
  claims: {
    statusHelp: Record<string, string>;
    alreadyManaged: string;
    managedHelp: string;
    manageListing: string;
    admin: { title: string; approve: string; reject: string };
  };
};
const arMessages = JSON.parse(
  readFileSync(new URL("../messages/ar.json", import.meta.url), "utf8"),
) as typeof frMessages;
const enMessages = JSON.parse(
  readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"),
) as typeof frMessages;

const CLAIM_STATUSES = [
  "pending_review",
  "needs_more_information",
  "approved",
  "rejected",
  "withdrawn",
  "superseded",
] as const;

describe("Claim workspace routes and copy", () => {
  it("keeps claimant and admin Claim routes under /espace for FR, AR, and EN", () => {
    for (const locale of publishedLocales) {
      assert.equal(
        `/${locale}${pathnames.workspaceClaims}`,
        `/${locale}/espace/revendications`,
      );
      assert.equal(
        `/${locale}${pathnames.workspaceAdminClaims}`,
        `/${locale}/espace/admin/revendications`,
      );
    }
    assert.equal(getLocaleDirection("ar"), "rtl");
    assert.equal(getLocaleDirection("fr"), "ltr");
    assert.equal(getLocaleDirection("en"), "ltr");
    assert.equal(isWorkspacePathname(pathnames.workspaceClaims), true);
    assert.equal(isWorkspacePathname(pathnames.workspaceAdminClaims), true);
  });

  it("explains every Claim status in FR, AR, and EN without French fallback", () => {
    assert.equal(
      frMessages.claims.statusHelp.pending_review,
      "Votre demande est en cours d’examen.",
    );
    assert.equal(
      frMessages.claims.statusHelp.needs_more_information,
      "Annuaire Santé a besoin d’informations complémentaires.",
    );
    assert.equal(
      frMessages.claims.statusHelp.approved,
      "Votre demande a été approuvée.",
    );
    assert.equal(
      frMessages.claims.statusHelp.rejected,
      "Votre demande n’a pas été approuvée.",
    );
    assert.equal(frMessages.claims.statusHelp.withdrawn, "Demande retirée.");
    assert.equal(
      frMessages.claims.statusHelp.superseded,
      "Cette fiche est maintenant gérée.",
    );
    assert.equal(frMessages.claims.manageListing, "Gérer la fiche");
    assert.match(frMessages.claims.managedHelp, /membres/);

    for (const status of CLAIM_STATUSES) {
      assert.notEqual(arMessages.claims.statusHelp[status], "");
      assert.notEqual(enMessages.claims.statusHelp[status], "");
      assert.notEqual(
        arMessages.claims.statusHelp[status],
        frMessages.claims.statusHelp[status],
      );
      assert.notEqual(
        enMessages.claims.statusHelp[status],
        frMessages.claims.statusHelp[status],
      );
    }
    assert.notEqual(
      enMessages.claims.alreadyManaged,
      frMessages.claims.alreadyManaged,
    );
    assert.notEqual(
      arMessages.claims.admin.title,
      frMessages.claims.admin.title,
    );
    assert.ok(enMessages.claims.admin.approve);
    assert.ok(enMessages.claims.admin.reject);
  });
});

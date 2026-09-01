import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pathnames } from "../routing/pathnames.ts";

const MAIN_NAV_HREFS = [
  pathnames.home,
  pathnames.professionalsHub,
  pathnames.companiesHub,
  pathnames.equipmentHub,
  pathnames.homeCareHub,
  pathnames.guidesHub,
] as const;

function isActiveNavHref(pathname: string, href: string): boolean {
  if (href === pathnames.home) {
    return pathname === pathnames.home;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

describe("main navigation", () => {
  it("uses locale-free routes without hash anchors", () => {
    for (const href of MAIN_NAV_HREFS) {
      assert.equal(href.includes("#"), false);
      assert.equal(href.startsWith("/"), true);
    }

    assert.deepEqual(
      [...MAIN_NAV_HREFS],
      [
        "/",
        "/professionnels-de-sante",
        "/entreprises",
        "/materiel-medical",
        "/services-a-domicile",
        "/guides",
      ],
    );
  });

  it("marks the current section without treating home as a prefix", () => {
    assert.equal(isActiveNavHref("/", pathnames.home), true);
    assert.equal(isActiveNavHref("/entreprises", pathnames.home), false);
    assert.equal(
      isActiveNavHref("/professionnels-de-sante", pathnames.professionalsHub),
      true,
    );
    assert.equal(
      isActiveNavHref(
        "/professionnels-de-sante/cardiologue",
        pathnames.professionalsHub,
      ),
      true,
    );
    assert.equal(
      isActiveNavHref(
        "/professionnel/dr-salma-bennani",
        pathnames.professionalsHub,
      ),
      false,
    );
  });
});

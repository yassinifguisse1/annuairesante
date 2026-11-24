// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => pathname,
}));

import { PublicFooter } from "@/components/footer/public-footer";

function renderFooter() {
  return renderToStaticMarkup(
    createElement(
      PublicFooter,
      null,
      createElement("footer", { "data-testid": "public-footer" }, "Public"),
    ),
  );
}

describe("PublicFooter", () => {
  beforeEach(() => {
    pathname = "/";
  });

  it("keeps the public footer on public pages", () => {
    expect(renderFooter()).toContain('data-testid="public-footer"');
  });

  it("removes the public footer from every authenticated workspace route", () => {
    pathname = "/espace/admin";
    expect(renderFooter()).toBe("");
  });

  it("removes the public footer from the sign-in route", () => {
    pathname = "/connexion";
    expect(renderFooter()).toBe("");
  });

  it("removes the public footer from every Studio route", () => {
    pathname = "/studio/revision";
    expect(renderFooter()).toBe("");
  });
});

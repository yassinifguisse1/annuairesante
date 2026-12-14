// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => pathname,
}));

import { PublicNavbar, PublicNavbarContent } from "@/components/navigation/public-navbar";

function renderNavbar() {
  return renderToStaticMarkup(
    createElement(
      PublicNavbar,
      null,
      createElement("nav", { "data-testid": "public-navbar" }, "Public"),
    ),
  );
}

function renderNavbarContent() {
  return renderToStaticMarkup(
    createElement(PublicNavbarContent, {
      publicContent: createElement("div", { "data-testid": "public-nav-content" }, "Public nav"),
      workspaceContent: createElement("div", { "data-testid": "workspace-nav-content" }, "Workspace nav"),
    }),
  );
}

describe("PublicNavbar", () => {
  beforeEach(() => {
    pathname = "/";
  });

  it("keeps the public navbar on public pages", () => {
    expect(renderNavbar()).toContain('data-testid="public-navbar"');
  });

  it("removes the public navbar from every Studio route", () => {
    pathname = "/studio/contenus/example-guide";
    expect(renderNavbar()).toBe("");
  });

  it("keeps the navbar shell on workspace routes while swapping to slim workspace chrome", () => {
    expect(renderNavbarContent()).toContain('data-testid="public-nav-content"');
    expect(renderNavbarContent()).not.toContain('data-testid="workspace-nav-content"');

    pathname = "/espace/professionnel/dr-example";
    expect(renderNavbar()).toContain('data-testid="public-navbar"');
    expect(renderNavbarContent()).toContain('data-testid="workspace-nav-content"');
    expect(renderNavbarContent()).not.toContain('data-testid="public-nav-content"');
  });
});

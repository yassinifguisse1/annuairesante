// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => pathname,
}));

import { PublicNavbar } from "@/components/navigation/public-navbar";

function renderNavbar() {
  return renderToStaticMarkup(
    createElement(
      PublicNavbar,
      null,
      createElement("nav", { "data-testid": "public-navbar" }, "Public"),
    ),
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
});

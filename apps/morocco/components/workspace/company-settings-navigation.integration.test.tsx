// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
    "aria-current": ariaCurrent,
  }: {
    href: string;
    children: unknown;
    className?: string;
    "aria-current"?: string;
  }) =>
    createElement(
      "a",
      { href, className, "aria-current": ariaCurrent },
      children as never,
    ),
  useRouter: () => ({ push: vi.fn() }),
}));

import { CompanySettingsLayout } from "@/components/workspace/company-settings-navigation";

function render(
  activeSection: Parameters<
    typeof CompanySettingsLayout
  >[0]["activeSection"],
) {
  return renderToStaticMarkup(
    <CompanySettingsLayout
      activeSection={activeSection}
      slug="company-example"
    >
      <div>Existing form</div>
    </CompanySettingsLayout>,
  );
}

describe("CompanySettingsLayout", () => {
  it("links every settings item to its existing URL without introducing routes", () => {
    const html = render("profile");

    for (const section of [
      "profile",
      "categories",
      "branches",
      "services",
      "equipment",
      "coverage",
      "contacts",
      "affiliations",
    ]) {
      expect(html).toContain(
        `href="/espace/entreprise/company-example?section=${section}"`,
      );
    }
    expect(html).toContain("Existing form");
    expect(html).toContain('aria-label="companySettingsNavLabel"');
    expect(html).toContain('aria-label="companySettingsSelectLabel"');
    expect(html).toContain('id="company-settings-section"');
    expect(html).not.toContain("overflow-x-auto");
    expect(html).toContain("min-[1180px]:hidden");
    expect(html).toContain("min-[1180px]:flex");
  });

  it.each([
    "profile",
    "categories",
    "branches",
    "services",
    "equipment",
    "coverage",
    "contacts",
    "affiliations",
  ] as const)(
    "marks only %s as the exact secondary destination",
    (section) => {
      const html = render(section);
      const activeHref = `/espace/entreprise/company-example?section=${section}`;
      expect(html).toMatch(
        new RegExp(
          `href="${activeHref.replace("?", "\\?")}"[^>]*aria-current="page"`,
        ),
      );
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    },
  );

  it("renders an RTL-safe horizontal tab indicator", () => {
    const html = render("services");
    expect(html).toContain("after:inset-x-3");
    expect(html).toContain("whitespace-nowrap");
    expect(html).toContain("text-start");
  });
});

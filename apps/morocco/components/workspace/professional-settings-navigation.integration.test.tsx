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

import { ProfessionalSettingsLayout } from "@/components/workspace/professional-settings-navigation";

function render(
  activeSection: Parameters<
    typeof ProfessionalSettingsLayout
  >[0]["activeSection"],
) {
  return renderToStaticMarkup(
    <ProfessionalSettingsLayout
      activeSection={activeSection}
      slug="dr-example"
    >
      <div>Existing form</div>
    </ProfessionalSettingsLayout>,
  );
}

describe("ProfessionalSettingsLayout", () => {
  it("groups every existing professional form under settings navigation", () => {
    const html = render("profile");

    for (const section of [
      "profile",
      "profession",
      "services",
      "languages",
      "locations",
      "coverage",
      "contacts",
      "affiliations",
    ]) {
      expect(html).toContain(
        `href="/espace/professionnel/dr-example?section=${section}"`,
      );
    }
    expect(html).toContain("Existing form");
    expect(html).toContain('aria-label="professionalSettingsNavLabel"');
    expect(html).toContain('aria-label="professionalSettingsSelectLabel"');
    expect(html).toContain('id="professional-settings-section"');
    expect(html).toContain("min-[1180px]:hidden");
    expect(html).toContain("min-[1180px]:flex");
  });

  it.each([
    "profile",
    "profession",
    "services",
    "languages",
    "locations",
    "coverage",
    "contacts",
    "affiliations",
  ] as const)("marks only %s as active", (section) => {
    const html = render(section);
    const activeHref = `/espace/professionnel/dr-example?section=${section}`;

    expect(html).toMatch(
      new RegExp(
        `href="${activeHref.replace("?", "\\?")}"[^>]*aria-current="page"`,
      ),
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
});

// @vitest-environment node
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const controls = vi.hoisted(() => ({
  locale: "en",
  access: { isMember: true, permissionKeys: ["editorial.read", "editorial.manage", "editorial.publish"] },
  cursor: 0,
  states: new Map<number, unknown>(),
  effects: [] as Array<() => void | (() => void)>,
  refs: [] as Array<{ current: unknown }>,
}));

vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => {
      const slot = controls.cursor++;
      if (!controls.states.has(slot)) controls.states.set(slot, typeof initial === "function" ? (initial as () => T)() : initial);
      return [controls.states.get(slot) as T, (next: T | ((old: T) => T)) => {
        const old = controls.states.get(slot) as T;
        controls.states.set(slot, typeof next === "function" ? (next as (old: T) => T)(old) : next);
      }];
    },
    useEffect: (effect: () => void | (() => void)) => { controls.effects.push(effect); },
    useRef: (initial: unknown) => {
      const ref = { current: initial };
      controls.refs.push(ref);
      return ref;
    },
  };
});

vi.mock("next-intl", async () => {
  const messages = (await import("../../messages/en.json")).default;
  return {
    useLocale: () => controls.locale,
    useTranslations: (namespace: string) => (key: string, args: Record<string, unknown> = {}) => {
      let value: unknown = messages;
      for (const part of `${namespace}.${key}`.split(".")) value = (value as Record<string, unknown>)[part];
      if (typeof value !== "string") throw new Error(`Missing message ${namespace}.${key}`);
      return value.replace(/\{(\w+)\}/g, (_, token: string) => String(args[token] ?? `{${token}}`));
    },
  };
});
vi.mock("@/i18n/navigation", async () => {
  const { createElement } = await import("react");
  return { Link: ({ children, ...props }: Record<string, unknown>) => createElement("a", props, children as ReactNode), usePathname: () => "/studio/contenus" };
});
vi.mock("convex/react", () => ({ useQuery: () => controls.access }));
vi.mock("@/components/auth/auth-transition", () => ({ useAuthTransition: () => ({ isSigningOut: false }) }));
vi.mock("@/components/auth/use-resolved-convex-auth", () => ({ useResolvedConvexAuth: () => ({ isAuthenticated: true, isLoading: false }) }));
vi.mock("@/components/auth/use-sign-out-without-return-to", () => ({ useSignOutWithoutReturnTo: () => ({ signOut: vi.fn() }) }));
vi.mock("@/components/workspace/require-auth", () => ({ RequireAuth: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/navigation/language-selector", () => ({ LanguageSelector: () => null }));
vi.mock("@/components/ui/select", async () => {
  const { createElement } = await import("react");
  return { SelectField: ({ dir, options, value, "aria-label": label }: { dir?: string; options: Array<{value: string; label: string}>; value?: string; "aria-label"?: string }) =>
    createElement("select", { dir, value, "aria-label": label, onChange: () => {} }, options.map(option => createElement("option", { key: option.value, value: option.value }, option.label))) };
});
vi.mock("next-intl/server", () => ({ setRequestLocale: vi.fn(), getTranslations: vi.fn() }));
vi.mock("@/lib/studio-access", () => ({ resolveStudioRedirect: vi.fn(async () => null) }));

import { StudioShell } from "./studio-shell";
import { EditorialContentInventory } from "./editorial-content-inventory";
import { EditorialCategories } from "./editorial-categories";
import { EditorialContentEditor } from "./editorial-content-editor";
import { EditorialReviewQueue } from "./editorial-review-queue";
import { EDITORIAL_CATEGORIES, EDITORIAL_CONTENTS } from "./editorial-fixtures";
import StudioEditorPage from "@/app/[locale]/studio/contenus/[slug]/page";

function render(node: ReactNode) {
  controls.cursor = 0;
  controls.effects = [];
  controls.refs = [];
  return renderToStaticMarkup(node);
}
function resetState() { controls.states.clear(); }

beforeEach(() => {
  vi.unstubAllGlobals();
  controls.locale = "en";
  controls.access = { isMember: true, permissionKeys: ["editorial.read", "editorial.manage", "editorial.publish"] };
  resetState();
});

describe("Step 11 Studio presentation regressions", () => {
  it.each(["fr", "ar", "en"] as const)("preserves %s review locale in desktop/mobile links and the editor route", async (code) => {
    const fixture = EDITORIAL_CONTENTS[0]!;
    const original = fixture.locales[code];
    // EN is intentionally absent from production fixtures. Add a version only
    // for this test to cover a future selectable EN review row.
    fixture.locales[code] = { ...fixture.locales.fr!, status: "in_review", title: `${code} review title` };
    try {
      const queue = render(createElement(EditorialReviewQueue));
      const href = `/studio/contenus/${fixture.slug}?contentLocale=${code}`;
      expect(queue.split(`href="${href}"`).length - 1).toBe(2);
      const url = new URL(`/en${href}`, "https://example.test");
      const editor = await StudioEditorPage({
        params: Promise.resolve({ locale: "en", slug: fixture.slug }),
        searchParams: Promise.resolve({ contentLocale: url.searchParams.get("contentLocale")! }),
      });
      resetState();
      const markup = render(createElement(StudioShell, null, editor));
      expect(markup).toContain(`dir="${code === "ar" ? "rtl" : "ltr"}" lang="${code}"`);
      expect(markup).toContain(`value="${code} review title"`);
      expect(markup).toContain(`/${code}/guides/${fixture.slug}`);
      expect(markup).toContain("Save draft");
      expect(markup).toContain('<select dir="ltr"');
      expect(controls.locale).toBe("en");
    } finally {
      fixture.locales[code] = original;
    }
  });

  it.each(["unsupported", "AR", "", ["ar", "fr"], undefined])("uses the safe default for invalid or missing contentLocale %j", async (contentLocale) => {
    const fixture = EDITORIAL_CONTENTS[0]!;
    const editor = await StudioEditorPage({
      params: Promise.resolve({ locale: "en", slug: fixture.slug }),
      searchParams: Promise.resolve(contentLocale === undefined ? {} : { contentLocale }),
    });
    const markup = render(createElement(StudioShell, null, editor));
    expect(markup).toContain('dir="ltr" lang="fr"');
    expect(markup).toContain(`value="${fixture.locales.fr!.title}"`);
    expect(markup).toContain(`/fr/guides/${fixture.slug}`);
  });

  it("falls back when a supported requested version does not exist", async () => {
    const fixture = EDITORIAL_CONTENTS[0]!;
    expect(fixture.locales.en).toBeNull();
    const editor = await StudioEditorPage({
      params: Promise.resolve({ locale: "en", slug: fixture.slug }),
      searchParams: Promise.resolve({ contentLocale: "en" }),
    });
    expect(render(createElement(StudioShell, null, editor))).toContain(`value="${fixture.locales.fr!.title}"`);
  });

  it("opens the actual AR review fixture in Arabic with English UI and RTL fields/previews", async () => {
    const fixture = EDITORIAL_CONTENTS[0]!;
    expect(fixture.locales.ar?.status).toBe("in_review");
    const editor = await StudioEditorPage({
      params: Promise.resolve({ locale: "en", slug: fixture.slug }),
      searchParams: Promise.resolve({ contentLocale: "ar" }),
    });
    const markup = render(createElement(StudioShell, null, editor));
    expect(markup).toContain(`value="${fixture.locales.ar!.title}"`);
    expect(markup).toContain("Submit for review");
    expect(markup).toMatch(/<input dir="rtl" lang="ar"[^>]*maxLength="70"/);
    expect(markup).toMatch(/<textarea dir="rtl" lang="ar"[^>]*maxLength="165"/);
    expect(markup.match(/dir="rtl" lang="ar"/g)?.length).toBeGreaterThanOrEqual(7);
    expect(markup).toContain('dir="ltr" translate="no">/ar/guides/');
    expect(markup).toContain('<select dir="ltr"');
  });

  it("renders one shared pager outside the desktop-only table and reaches all inventory rows", () => {
    const first = render(createElement(EditorialContentInventory));
    expect(first.match(/aria-label="Content pages"/g)).toHaveLength(1);
    const desktopStart = first.indexOf('hidden overflow-hidden md:block');
    const mobileStart = first.indexOf('grid gap-3 md:hidden');
    const pager = first.indexOf('aria-label="Content pages"');
    expect(desktopStart).toBeGreaterThan(-1);
    expect(pager).toBeGreaterThan(mobileStart);
    // Inventory's seventh local state is the shared page index.
    controls.states.set(6, 1);
    const second = render(createElement(EditorialContentInventory));
    expect(second).toContain(`9–${EDITORIAL_CONTENTS.length}`);
    expect(second).toContain(EDITORIAL_CONTENTS[8]!.slug);
    expect(second).not.toContain(`href="/studio/contenus/${EDITORIAL_CONTENTS[0]!.slug}"`);
  });

  it("shows an explicit missing category name without a French fallback in EN", () => {
    const missing = EDITORIAL_CATEGORIES.find(category => category.name.en === null);
    expect(missing).toBeDefined();
    const markup = render(createElement(EditorialCategories));
    const mobile = markup.slice(markup.indexOf('grid gap-3 md:hidden'));
    expect(mobile).toContain("Missing");
    expect(mobile).not.toContain(missing!.name.fr);
  });

  it("uses content locale for SEO and previews and UI locale for selects", () => {
    const fixture = EDITORIAL_CONTENTS.find(content => content.locales.ar !== null)!;
    render(createElement(StudioShell, null, createElement(EditorialContentEditor, { slug: fixture.slug })));
    // Shell menu is slot 0; editor's active content locale is slot 2.
    controls.states.set(2, "ar");
    const markup = render(createElement(StudioShell, null, createElement(EditorialContentEditor, { slug: fixture.slug })));
    expect(markup).toContain('dir="rtl" lang="ar"');
    expect(markup).toMatch(/<input dir="rtl" lang="ar"[^>]*maxLength="70"/);
    expect(markup).toMatch(/<textarea dir="rtl" lang="ar"[^>]*maxLength="165"/);
    expect(markup).toContain('dir="ltr" translate="no">/ar/guides/');
    expect(markup).toContain('<select dir="ltr"');
    controls.locale = "ar";
    const rtlUi = render(createElement(StudioShell, null, createElement(EditorialContentEditor, { slug: fixture.slug })));
    expect(rtlUi).toContain('<select dir="rtl"');
  });

  it("denies a revoked read capability even if membership/manage/publish remain", () => {
    controls.access.permissionKeys = ["editorial.manage", "editorial.publish"];
    const denied = render(createElement(StudioShell, null, createElement("p", null, "PRIVATE_FIXTURE_SCREEN")));
    expect(denied).not.toContain("PRIVATE_FIXTURE_SCREEN");
    controls.access.permissionKeys = ["editorial.read"];
    expect(render(createElement(StudioShell, null, createElement("p", null, "PRIVATE_FIXTURE_SCREEN")))).toContain("PRIVATE_FIXTURE_SCREEN");
  });

  it("closes an open drawer on desktop resize and releases scrolling, focus and key handlers", () => {
    const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const body = { style: { overflow: "auto" } };
    const documentMock = { body, addEventListener: vi.fn(), removeEventListener: vi.fn(), activeElement: null };
    vi.stubGlobal("window", { matchMedia: () => media });
    vi.stubGlobal("document", documentMock);
    controls.states.set(0, true);
    const open = render(createElement(StudioShell, null, createElement("p", null, "Content")));
    expect(open).toContain('inert=""');
    const trigger = { focus: vi.fn() };
    const main = { focus: vi.fn() };
    controls.refs[0]!.current = trigger;
    controls.refs[1]!.current = { querySelectorAll: () => [] };
    controls.refs[2]!.current = main;
    const cleanups = controls.effects.map(effect => effect());
    expect(body.style.overflow).toBe("hidden");
    media.matches = true;
    const listener = media.addEventListener.mock.calls.find(call => call[0] === "change")![1] as () => void;
    listener();
    expect(controls.states.get(0)).toBe(false);
    cleanups.forEach(cleanup => cleanup?.());
    expect(body.style.overflow).toBe("auto");
    expect(documentMock.removeEventListener).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(media.removeEventListener).toHaveBeenCalledWith("change", listener);
    expect(main.focus).toHaveBeenCalledOnce();
    expect(trigger.focus).not.toHaveBeenCalled();
    expect(render(createElement(StudioShell, null, createElement("p", null, "Content")))).not.toContain('inert=""');
  });
});

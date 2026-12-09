// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the external boundaries the provider depends on so the real
// AuthTransitionProvider + useSignOutWithoutReturnTo can be exercised in
// isolation. Everything else (context wiring, the hook, the shared type) is the
// real implementation. Written with createElement rather than JSX so the file
// needs no React vite plugin to be parsed.
const convexSignOut = vi.fn(async () => undefined);
const routerReplace = vi.fn();

vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: convexSignOut }),
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: routerReplace }),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

import { AuthTransitionProvider } from "@/components/auth/auth-transition";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import type { SignOutWithoutReturnToResult } from "@/lib/auth-transition";

const capture: { value?: SignOutWithoutReturnToResult | undefined } = {};

function Consumer() {
  // Reads through the exact path that threw "signOut is not a function":
  // the hook destructures the auth transition context value. Capturing the
  // value during render is intentional for this test-only probe.
  // eslint-disable-next-line react-hooks/immutability
  capture.value = useSignOutWithoutReturnTo();
  return null;
}

function renderProvider(): SignOutWithoutReturnToResult | undefined {
  capture.value = undefined;
  renderToStaticMarkup(
    createElement(AuthTransitionProvider, null, createElement(Consumer)),
  );
  return capture.value;
}

describe("useSignOutWithoutReturnTo integration", () => {
  beforeEach(() => {
    convexSignOut.mockClear();
    routerReplace.mockClear();
  });

  afterEach(() => {
    capture.value = undefined;
  });

  it("exposes a callable signOut and a boolean isSigningOut", () => {
    const captured = renderProvider();

    expect(captured).toBeDefined();
    // Regression guard: the account menu calls `void signOut()`. If the hook
    // ever returns a bare function again, this is not a function.
    expect(typeof captured?.signOut).toBe("function");
    expect(typeof captured?.isSigningOut).toBe("boolean");
    expect(captured?.isSigningOut).toBe(false);
  });

  it("invokes Convex sign-out and returns to the sign-in page", async () => {
    const captured = renderProvider();

    await captured?.signOut();

    expect(convexSignOut).toHaveBeenCalledTimes(1);
    expect(routerReplace).toHaveBeenCalledTimes(1);
    // Sign-out returns to the sign-in page with no returnTo query.
    expect(String(routerReplace.mock.calls[0]?.[0])).not.toContain("returnTo");
  });
});

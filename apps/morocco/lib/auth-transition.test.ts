import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  AUTH_TRANSITION_PHASES,
  type AuthTransitionPhase,
  authStatusMessageKey,
  authSubmitLabelKey,
  canBeginAuthTransition,
  isAuthFormLocked,
  runSignOutTransition,
  shouldSubscribeToPrivateQuery,
  shouldShowAuthOverlay,
  submitPhaseForFlow,
} from "./auth-transition.ts";

function signOutHarness(convexSignOut: () => Promise<void>): {
  deps: Parameters<typeof runSignOutTransition>[0];
  calls: string[];
  phases: AuthTransitionPhase[];
  getInFlight: () => boolean;
  completedWhenIdle: () => number | undefined;
} {
  let inFlight = false;
  let completedSignOuts = 0;
  let completedAtIdle: number | undefined;
  const calls: string[] = [];
  const phases: AuthTransitionPhase[] = [];
  return {
    calls,
    phases,
    getInFlight: () => inFlight,
    completedWhenIdle: () => completedAtIdle,
    deps: {
      isInFlight: () => inFlight,
      setInFlight: (value) => {
        inFlight = value;
      },
      setPhase: (phase) => {
        phases.push(phase);
        if (phase === "idle") completedAtIdle = completedSignOuts;
      },
      navigateToSignIn: () => {
        calls.push("navigate");
      },
      convexSignOut: async () => {
        calls.push("convexSignOut");
        await convexSignOut();
      },
      onSignOutComplete: () => {
        completedSignOuts += 1;
      },
    },
  };
}

const messageLocales = ["fr", "ar", "en"] as const;

function authMessages(locale: (typeof messageLocales)[number]) {
  const parsed = JSON.parse(
    readFileSync(
      new URL(`../messages/${locale}.json`, import.meta.url),
      "utf8",
    ),
  ) as { auth: Record<string, string> };
  return parsed.auth;
}

describe("auth transition phases", () => {
  it("maps the submit button label to the flow and busy state", () => {
    assert.equal(authSubmitLabelKey("signIn", false), "signIn");
    assert.equal(authSubmitLabelKey("signUp", false), "signUp");
    // Test 1 + 2: pressing submit immediately switches to an in-flight label.
    assert.equal(authSubmitLabelKey("signIn", true), "signingIn");
    assert.equal(authSubmitLabelKey("signUp", true), "creatingAccount");
  });

  it("derives the in-flight phase from the flow", () => {
    assert.equal(submitPhaseForFlow("signIn"), "signingIn");
    assert.equal(submitPhaseForFlow("signUp"), "creatingAccount");
  });

  it("announces a status message for every active phase", () => {
    assert.equal(authStatusMessageKey("idle"), null);
    assert.equal(authStatusMessageKey("signingIn"), "signingIn");
    assert.equal(authStatusMessageKey("creatingAccount"), "creatingAccount");
    // Test 5 + 6: destination resolution keeps a transitional message.
    assert.equal(authStatusMessageKey("resolving"), "preparingWorkspace");
    assert.equal(authStatusMessageKey("signingOut"), "signingOut");
  });

  it("shows the global overlay only for cross-page sign-out", () => {
    // Test 9: sign-out blocks the private shell; inline phases do not.
    assert.equal(shouldShowAuthOverlay("signingOut"), true);
    for (const phase of AUTH_TRANSITION_PHASES) {
      if (phase === "signingOut") continue;
      assert.equal(shouldShowAuthOverlay(phase), false);
    }
  });

  it("subscribes to private queries only while authenticated and idle", () => {
    assert.equal(
      shouldSubscribeToPrivateQuery({
        isAuthenticated: true,
        isAuthLoading: false,
        isSigningOut: false,
      }),
      true,
    );
    assert.equal(
      shouldSubscribeToPrivateQuery({
        isAuthenticated: true,
        isAuthLoading: false,
        isSigningOut: true,
      }),
      false,
    );
    assert.equal(
      shouldSubscribeToPrivateQuery({
        isAuthenticated: false,
        isAuthLoading: false,
        isSigningOut: false,
      }),
      false,
    );
    assert.equal(
      shouldSubscribeToPrivateQuery({
        isAuthenticated: true,
        isAuthLoading: true,
        isSigningOut: false,
      }),
      false,
    );
  });

  it("prevents duplicate transitions once one is in flight", () => {
    // Test 3 + 8: only an idle machine may begin a new transition.
    assert.equal(canBeginAuthTransition("idle"), true);
    assert.equal(canBeginAuthTransition("signingIn"), false);
    assert.equal(canBeginAuthTransition("signingOut"), false);
    assert.equal(canBeginAuthTransition("resolving"), false);
  });

  it("locks the form only while submitting", () => {
    assert.equal(isAuthFormLocked(true), true);
    assert.equal(isAuthFormLocked(false), false);
  });
});

describe("auth transition copy", () => {
  const requiredKeys = [
    "signingIn",
    "creatingAccount",
    "preparingWorkspace",
    "signingOut",
    "checkingAccess",
  ] as const;

  for (const locale of messageLocales) {
    it(`provides ${locale.toUpperCase()} loading copy`, () => {
      const auth = authMessages(locale);
      for (const key of requiredKeys) {
        assert.equal(
          typeof auth[key],
          "string",
          `missing auth.${key} in ${locale}.json`,
        );
        assert.ok((auth[key] ?? "").trim().length > 0);
      }
    });
  }

  it("does not copy French loading copy into English", () => {
    // Test 12 + 13: EN and FR loading strings are genuinely localized.
    const fr = authMessages("fr");
    const en = authMessages("en");
    assert.notEqual(en.signingIn, fr.signingIn);
    assert.notEqual(en.signingOut, fr.signingOut);
  });
});

describe("runSignOutTransition", () => {
  it("enters the overlay phase before navigating, then signs out", async () => {
    const harness = signOutHarness(async () => undefined);
    await runSignOutTransition(harness.deps);

    // signingOut is entered before navigation so private content is covered.
    assert.equal(harness.phases[0], "signingOut");
    assert.deepEqual(harness.calls, ["navigate", "convexSignOut"]);
    // Ends idle with the guard released so a later session can sign out again.
    assert.equal(harness.phases.at(-1), "idle");
    assert.equal(harness.getInFlight(), false);
    assert.equal(harness.completedWhenIdle(), 1);
  });

  it("ignores re-entrant calls while a sign-out is in flight", async () => {
    let release: (() => void) | undefined;
    const harness = signOutHarness(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );

    const first = runSignOutTransition(harness.deps);
    // A second click while the first is pending must be a no-op.
    await runSignOutTransition(harness.deps);
    assert.equal(
      harness.calls.filter((call) => call === "convexSignOut").length,
      1,
    );

    release?.();
    await first;
    assert.equal(
      harness.calls.filter((call) => call === "convexSignOut").length,
      1,
    );
    assert.equal(harness.completedWhenIdle(), 1);
  });

  it("recovers without leaving the overlay stuck when sign-out fails", async () => {
    const harness = signOutHarness(async () => {
      throw new Error("network down");
    });

    // Must not reject: the caller stays on the current screen.
    await runSignOutTransition(harness.deps);

    assert.equal(harness.phases.at(-1), "idle");
    assert.equal(harness.getInFlight(), false);
    assert.equal(harness.completedWhenIdle(), 0);
    // A retry is possible after recovery.
    await runSignOutTransition(harness.deps);
    assert.equal(
      harness.calls.filter((call) => call === "convexSignOut").length,
      2,
    );
  });
});

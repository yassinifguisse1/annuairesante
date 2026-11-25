/**
 * Pure helpers describing authentication transition phases.
 *
 * These functions carry no React or DOM dependency so they can be unit tested
 * with `node --test`. They only decide *what* to show during an auth
 * transition; the authorization model, returnTo rules, and post-login
 * destination logic live elsewhere and are intentionally untouched here.
 */

export type AuthFlow = "signIn" | "signUp";

export type AuthTransitionPhase =
  | "idle"
  | "signingIn"
  | "creatingAccount"
  | "resolving"
  | "signingOut";

export const AUTH_TRANSITION_PHASES: readonly AuthTransitionPhase[] = [
  "idle",
  "signingIn",
  "creatingAccount",
  "resolving",
  "signingOut",
] as const;

/** The in-flight submit phase implied by the active sign-in/up flow. */
export function submitPhaseForFlow(
  flow: AuthFlow,
): "signingIn" | "creatingAccount" {
  return flow === "signIn" ? "signingIn" : "creatingAccount";
}

/**
 * Translation key for the submit button label. Idle shows the action; the
 * in-flight label depends on whether the user is signing in or creating an
 * account.
 */
export type AuthSubmitLabelKey =
  | "signIn"
  | "signUp"
  | "signingIn"
  | "creatingAccount";

export function authSubmitLabelKey(
  flow: AuthFlow,
  submitting: boolean,
): AuthSubmitLabelKey {
  if (!submitting) {
    return flow === "signIn" ? "signIn" : "signUp";
  }
  return submitPhaseForFlow(flow);
}

/**
 * Translation key for the status text announced through an aria-live region
 * while a transition is in progress, or `null` when idle.
 */
export type AuthStatusMessageKey =
  | "signingIn"
  | "creatingAccount"
  | "preparingWorkspace"
  | "signingOut";

export function authStatusMessageKey(
  phase: AuthTransitionPhase,
): AuthStatusMessageKey | null {
  switch (phase) {
    case "signingIn":
      return "signingIn";
    case "creatingAccount":
      return "creatingAccount";
    case "resolving":
      return "preparingWorkspace";
    case "signingOut":
      return "signingOut";
    case "idle":
      return null;
  }
}

/**
 * The global full-page overlay is reserved for cross-page sign-out, so private
 * Provider/Admin content cannot be interacted with while the session is being
 * destroyed. Sign-in and destination resolution are shown inline on the auth
 * page itself and must not also trigger the global overlay.
 */
export function shouldShowAuthOverlay(phase: AuthTransitionPhase): boolean {
  return phase === "signingOut";
}

/**
 * Whether a protected reactive query may remain subscribed for the current
 * authentication state. The explicit sign-out phase closes the small window
 * before Convex's authenticated state has propagated its next render.
 */
export function shouldSubscribeToPrivateQuery(options: {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  isSigningOut: boolean;
}): boolean {
  return (
    options.isAuthenticated &&
    !options.isAuthLoading &&
    !options.isSigningOut
  );
}

/**
 * Guards against duplicate auth requests: a new transition may begin only when
 * no other transition is in flight.
 */
export function canBeginAuthTransition(phase: AuthTransitionPhase): boolean {
  return phase === "idle";
}

/** Whether the auth form controls should be locked during submission. */
export function isAuthFormLocked(submitting: boolean): boolean {
  return submitting;
}

/**
 * The public contract of {@link useSignOutWithoutReturnTo} and the callable
 * subset of the auth transition context. Shared so the hook, the context value,
 * and every caller agree on the exact shape — a caller that treats the hook
 * result as a bare function fails to type-check against this.
 */
export type SignOutWithoutReturnToResult = {
  signOut: () => Promise<void>;
  isSigningOut: boolean;
};

export type SignOutTransitionDeps = {
  /** Whether a sign-out is already running (ref-backed in the provider). */
  isInFlight: () => boolean;
  setInFlight: (value: boolean) => void;
  setPhase: (phase: AuthTransitionPhase) => void;
  /** Navigate to the localized sign-in page with no returnTo. */
  navigateToSignIn: () => void;
  /** Convex Auth sign-out; destroys the session. */
  convexSignOut: () => Promise<void>;
  /** Record completion before returning to idle, even if navigation is pending. */
  onSignOutComplete: () => void;
};

/**
 * Pure orchestration for a cross-page sign-out, injected with its side effects
 * so it can be unit tested without React.
 *
 * - Ignores re-entrant calls so repeated clicks cannot fire duplicate requests.
 * - Enters the `signingOut` phase (overlay up) before navigating so private
 *   content is covered while the session is destroyed.
 * - On failure, clears the phase and in-flight flag so the overlay is never
 *   left stuck and the user stays where they are.
 *
 * The established destination rule is unchanged: sign-out always returns to the
 * sign-in page without a stale returnTo.
 */
export async function runSignOutTransition(
  deps: SignOutTransitionDeps,
): Promise<void> {
  if (deps.isInFlight()) return;
  deps.setInFlight(true);
  deps.setPhase("signingOut");

  try {
    deps.navigateToSignIn();
    await deps.convexSignOut();
  } catch {
    deps.setInFlight(false);
    deps.setPhase("idle");
    return;
  }

  deps.onSignOutComplete();
  deps.setInFlight(false);
  deps.setPhase("idle");
}

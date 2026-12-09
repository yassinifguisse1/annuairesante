"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

import { useRouter } from "@/i18n/navigation";
import {
  type AuthTransitionPhase,
  type SignOutWithoutReturnToResult,
  authStatusMessageKey,
  runSignOutTransition,
  shouldShowAuthOverlay,
} from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type AuthTransitionContextValue = SignOutWithoutReturnToResult & {
  phase: AuthTransitionPhase;
  completedSignOuts: number;
};

const AuthTransitionContext = createContext<AuthTransitionContextValue | null>(
  null,
);

export function AuthTransitionProvider({ children }: { children: ReactNode }) {
  const { signOut: convexSignOut } = useAuthActions();
  const router = useRouter();
  const [phase, setPhase] = useState<AuthTransitionPhase>("idle");
  const [completedSignOuts, setCompletedSignOuts] = useState(0);
  // Ref-based guard so double clicks are rejected synchronously, before React
  // has re-rendered with the new phase.
  const inFlight = useRef(false);

  const signOut = useCallback(
    () =>
      runSignOutTransition({
        isInFlight: () => inFlight.current,
        setInFlight: (value) => {
          inFlight.current = value;
        },
        setPhase: (nextPhase) => {
          if (nextPhase === "signingOut") {
            // Convex Auth clears the session before useConvexAuth necessarily
            // publishes its next render. Commit this phase first so protected
            // useQuery subscriptions switch to "skip" before signOut runs.
            flushSync(() => setPhase(nextPhase));
            return;
          }
          setPhase(nextPhase);
        },
        navigateToSignIn: () => router.replace(pathnames.signIn),
        convexSignOut,
        onSignOutComplete: () => setCompletedSignOuts((count) => count + 1),
      }),
    [convexSignOut, router],
  );

  const value = useMemo<AuthTransitionContextValue>(
    () => ({
      phase,
      isSigningOut: phase === "signingOut",
      signOut,
      completedSignOuts,
    }),
    [phase, signOut, completedSignOuts],
  );

  return (
    <AuthTransitionContext.Provider value={value}>
      {children}
      <AuthTransitionOverlay phase={phase} />
    </AuthTransitionContext.Provider>
  );
}

export function useAuthTransition(): AuthTransitionContextValue {
  const context = useContext(AuthTransitionContext);
  if (context === null) {
    throw new Error(
      "useAuthTransition must be used within an AuthTransitionProvider",
    );
  }
  return context;
}

/**
 * A subtle translucent overlay shown during a cross-page sign-out. It captures
 * pointer input so the private Provider/Admin shell underneath is not
 * interactive while the session is being destroyed, and announces the
 * transition through an aria-live region.
 */
function AuthTransitionOverlay({ phase }: { phase: AuthTransitionPhase }) {
  const t = useTranslations("auth");
  const active = shouldShowAuthOverlay(phase);
  const messageKey = authStatusMessageKey(phase);
  const message = active && messageKey ? t(messageKey) : "";

  return (
    <div
      aria-hidden={active ? undefined : true}
      className={cn(
        "fixed inset-0 z-[200] flex items-center justify-center bg-[#fcfcfa]/80 backdrop-blur-sm transition-opacity duration-150 motion-reduce:transition-none",
        active ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      data-state={active ? "active" : "inactive"}
    >
      <div
        aria-busy={active || undefined}
        aria-live="assertive"
        className="flex items-center gap-3 rounded-full border border-[#142d3214] bg-white px-5 py-3 shadow-[0_18px_45px_rgba(35,65,67,0.14)]"
        role="status"
      >
        {active ? (
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin text-[#087f78] motion-reduce:animate-none"
            size={20}
            strokeWidth={2}
          />
        ) : null}
        <span className="text-sm font-[650] text-[#29464b]">{message}</span>
      </div>
    </div>
  );
}

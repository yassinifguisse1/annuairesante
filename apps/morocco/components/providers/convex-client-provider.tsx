"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexReactClient } from "convex/react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from "react";

import { AuthTransitionProvider } from "@/components/auth/auth-transition";
import { api } from "@/convex/_generated/api";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;
const ConvexConfiguredContext = createContext(convex !== null);

function CountryUserProvisioner() {
  const { isAuthenticated } = useConvexAuth();
  const countryUser = useQuery(
    api.users.queries.getCurrentUser,
    isAuthenticated ? {} : "skip",
  );
  const ensureCurrentUser = useMutation(api.users.mutations.ensureCurrentUser);
  const attempted = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      attempted.current = false;
      return;
    }

    if (countryUser === null && !attempted.current) {
      attempted.current = true;
      void ensureCurrentUser({}).catch(() => {
        // A protected operation will surface inactive/misconfigured accounts.
      });
    }
  }, [countryUser, ensureCurrentUser, isAuthenticated]);

  return null;
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (convex === null) {
    return (
      <ConvexConfiguredContext.Provider value={false}>
        {children}
      </ConvexConfiguredContext.Provider>
    );
  }

  return (
    <ConvexConfiguredContext.Provider value>
      <ConvexAuthNextjsProvider client={convex}>
        <CountryUserProvisioner />
        <AuthTransitionProvider>{children}</AuthTransitionProvider>
      </ConvexAuthNextjsProvider>
    </ConvexConfiguredContext.Provider>
  );
}

export function useIsConvexConfigured(): boolean {
  return useContext(ConvexConfiguredContext);
}

"use client";

import { useConvexAuth } from "convex/react";

export function useResolvedConvexAuth() {
  return useConvexAuth();
}

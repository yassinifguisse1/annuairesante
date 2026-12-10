/**
 * The `next/image` remote pattern for this Country Application's own Convex
 * file storage, derived from `NEXT_PUBLIC_CONVEX_URL`. Only that deployment's
 * `/api/storage/**` path is allowed, so no other host can be optimized.
 */
export type ConvexImagePattern = {
  protocol: "http" | "https";
  hostname: string;
  port: string;
  pathname: string;
  search: string;
};

export function convexImagePattern(convexUrl: string | undefined): ConvexImagePattern | null {
  if (!convexUrl) return null;
  let url: URL;
  try {
    url = new URL(convexUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return {
    protocol: url.protocol === "https:" ? "https" : "http",
    hostname: url.hostname,
    port: url.port,
    pathname: "/api/storage/**",
    search: "",
  };
}

/**
 * Loopback deployments (local development and browser tests) cannot go
 * through the image optimizer, which refuses local IPs; such images are
 * served unoptimized instead.
 */
export function isLoopbackImageUrl(value: string) {
  try {
    const { hostname } = new URL(value);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  } catch {
    return false;
  }
}

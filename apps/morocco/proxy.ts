import {
  convexAuthNextjsMiddleware,
} from "@convex-dev/auth/nextjs/server";
import createMiddleware from "next-intl/middleware";

import { routing } from "@/i18n/routing";

const intlMiddleware = createMiddleware(routing);
const isConvexConfigured = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

/**
 * Convex Auth must wrap next-intl so `/api/auth` can be proxied before
 * locale routing runs. When Convex is not configured, keep intl-only.
 */
export default isConvexConfigured
  ? convexAuthNextjsMiddleware((request) => intlMiddleware(request))
  : intlMiddleware;

export const config = {
  matcher: [
    // App routes (locale pages). Keep excluding generic /api so next-intl
    // is not forced onto unrelated handlers.
    "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
    // Convex Auth action proxy (required by @convex-dev/auth).
    "/api/auth",
    "/api/auth/:path*",
  ],
};

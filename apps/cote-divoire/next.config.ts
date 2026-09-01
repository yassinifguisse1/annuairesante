import type { NextConfig } from "next";

const nextConfig = {
  transpilePackages: [
    "@annuaire-sante/config",
    "@annuaire-sante/domain",
    "@annuaire-sante/i18n",
    "@annuaire-sante/ui",
  ],
  typedRoutes: true,
} satisfies NextConfig;

export default nextConfig;

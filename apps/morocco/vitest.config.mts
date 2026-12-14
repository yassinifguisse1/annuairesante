import { fileURLToPath } from "node:url";

import { transformWithEsbuild } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The app tsconfig sets `jsx: "preserve"` for Next.js, and no React vite
  // plugin is installed, so `.tsx` files reach import-analysis with raw JSX and
  // fail to parse. Transform them to plain JS first, before that step, using the
  // esbuild that vite already ships.
  plugins: [
    {
      name: "morocco-tsx-jsx",
      enforce: "pre",
      async transform(code: string, id: string) {
        if (!id.endsWith(".tsx")) return null;
        const result = await transformWithEsbuild(code, id, {
          loader: "tsx",
          jsx: "automatic",
        });
        return { code: result.code, map: result.map };
      },
    },
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "edge-runtime",
    include: [
      "convex/accounts/accountSuspension.test.ts",
      "convex/accounts/dataDeletion.test.ts",
      "convex/adminOverview/adminOverview.test.ts",
      "convex/authorization/accountSeparation.test.ts",
      "convex/authorization/adminTeam.test.ts",
      "convex/claims/claims.test.ts",
      "convex/companies/invitations.test.ts",
      "convex/companies/team.test.ts",
      "convex/professionals/invitations.test.ts",
      "convex/users/identity.test.ts",
      "convex/editorial/editorial.test.ts",
      "convex/geography/adminGeography.test.ts",
      "convex/leads/adminLeadOversight.test.ts",
      "convex/leads/leads.test.ts",
      "convex/leads/submitPublicLead.test.ts",
      "convex/listingRequests/listingRequests.test.ts",
      "convex/listingImports/listingImports.test.ts",
      "convex/listingQuality/listingQuality.test.ts",
      "convex/leads/leadSpam.test.ts",
      "convex/leads/professionalLeadAssignment.test.ts",
      "convex/leads/followUpAlerts.test.ts",
      "convex/notifications/notifications.test.ts",
      "convex/companies/equipmentProducts.test.ts",
      "convex/publicDirectory/equipmentOffers.test.ts",
      "convex/providers/selfService.test.ts",
      "convex/providers/onboardingLookup.test.ts",
      "convex/providers/adminListingManagement.test.ts",
      "convex/providers/listingControl.test.ts",
      "convex/providers/practical.test.ts",
      "convex/studio/studio.test.ts",
      "convex/taxonomies/taxonomies.test.ts",
      "convex/workspace/postLoginDestination.test.ts",
      "convex/verification/verification.test.ts",
      "convex/verification/uploads.test.ts",
      "convex/listingMedia/listingMedia.test.ts",
      "lib/studio-access.test.ts",
      "seo/company-category.integration.test.ts",
      "seo/editorial.integration.test.ts",
      "components/auth/auth-transition.integration.test.tsx",
      "components/auth/private-query-transition.integration.test.tsx",
      "components/footer/public-footer.integration.test.tsx",
      "components/public-directory/public-provider-cards.integration.test.tsx",
      "components/public-profile/profile-layout.integration.test.tsx",
      "components/studio/studio.integration.test.tsx",
      "components/navigation/public-navbar.integration.test.tsx",
      "components/workspace/company-custom-roles.integration.test.tsx",
      "components/workspace/company-overview.integration.test.tsx",
    ],
  },
});

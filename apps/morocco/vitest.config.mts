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
      "convex/editorial/editorial.test.ts",
      "convex/studio/studio.test.ts",
      "lib/studio-access.test.ts",
      "seo/editorial.integration.test.ts",
      "components/studio/studio.integration.test.tsx",
      "components/navigation/public-navbar.integration.test.tsx",
    ],
  },
});

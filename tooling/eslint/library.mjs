import eslint from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import typescriptEslint from "typescript-eslint";

export default defineConfig([
  eslint.configs.recommended,
  ...typescriptEslint.configs.recommended,
  globalIgnores(["dist/**", "node_modules/**"]),
]);

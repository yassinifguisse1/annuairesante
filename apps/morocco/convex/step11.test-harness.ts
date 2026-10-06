/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import type { GenericSchema, SchemaDefinition } from "convex/server";

// Only Step 11 functions and their existing seed/auth dependencies. No local
// ignored harness, Admin analytics, aggregate components, or CRM modules.
const modules = import.meta.glob([
  "./_generated/*.{js,ts}",
  "./editorial/{migration,queries,internalMutations}.ts",
  "./studio/{bootstrap,queries}.ts",
  "./taxonomies/seed.ts",
  "./geography/seed.ts",
  "./users/mutations.ts",
  "./authorization/{seed,admin,queries}.ts",
]);

export function createConvexTest<Schema extends GenericSchema>(
  schema: SchemaDefinition<Schema, boolean>,
) {
  return convexTest(schema, modules);
}

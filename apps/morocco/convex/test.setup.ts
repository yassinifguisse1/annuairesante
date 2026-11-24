/// <reference types="vite/client" />
import type { GenericSchema, SchemaDefinition } from "convex/server";
import { convexTest } from "convex-test";

const modules = import.meta.glob([
  "./**/*.ts",
  "./_generated/*.js",
  "!./**/*.*.ts",
  "!./devQa.ts",
]);

export function createConvexTest<Schema extends GenericSchema>(
  schema: SchemaDefinition<Schema, boolean>,
) {
  return convexTest(schema, modules);
}

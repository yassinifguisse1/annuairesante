/// <reference types="vite/client" />

import aggregateTest from "@convex-dev/aggregate/test";
import { convexTest as baseConvexTest } from "convex-test";
import type { GenericSchema, SchemaDefinition } from "convex/server";

export const modules = import.meta.glob("./**/*.{ts,js}");

const AGGREGATE_COMPONENTS = [
  "professionalsCurrent",
  "professionalCreation",
  "companiesCurrent",
  "companyCreation",
  "leadsCurrent",
  "leadCreation",
  "professionalClaimsCurrent",
  "companyClaimsCurrent",
  "professionalVerificationCurrent",
  "companyVerificationCurrent",
] as const;

/** Creates the standard Morocco backend test harness with app components. */
export function createConvexTest<Schema extends GenericSchema>(
  schema: SchemaDefinition<Schema, boolean>,
) {
  const testBackend = baseConvexTest(schema, modules);
  for (const component of AGGREGATE_COMPONENTS) {
    aggregateTest.register(
      testBackend as unknown as Parameters<typeof aggregateTest.register>[0],
      component,
    );
  }
  return testBackend;
}

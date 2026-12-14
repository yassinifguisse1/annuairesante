/// <reference types="vite/client" />
import type { GenericSchema, SchemaDefinition } from "convex/server";
import { convexTest } from "convex-test";

const modules = import.meta.glob([
  "./**/*.ts",
  "./_generated/*.js",
  "!./**/*.*.ts",
  "!./devQa.ts",
]);

let requestIp: string | null = null;

/** Sets the client IP that `ctx.meta.getRequestMetadata()` reports; null by default. */
export function setTestRequestIp(ip: string | null) {
  requestIp = ip;
}

type ConvexGlobal = { asyncSyscall: (op: string, jsonArgs: string) => Promise<string> };
const patched = new WeakSet<object>();

// convex-test does not implement the request metadata syscall yet.
function supportRequestMetadata() {
  const scope = globalThis as unknown as { Convex: ConvexGlobal };
  const original = scope.Convex;
  if (patched.has(original)) return;
  const wrapped = new Proxy(original, {
    get(target, property) {
      if (property !== "asyncSyscall") return Reflect.get(target, property);
      const { asyncSyscall } = target;
      return async (op: string, jsonArgs: string) =>
        op === "1.0/getRequestMetadata"
          ? JSON.stringify({ ip: requestIp, userAgent: null, requestId: "test", scheduledFunctionId: null, authToken: null })
          : await asyncSyscall(op, jsonArgs);
    },
  });
  patched.add(wrapped);
  scope.Convex = wrapped;
}

export function createConvexTest<Schema extends GenericSchema>(
  schema: SchemaDefinition<Schema, boolean>,
) {
  const t = convexTest(schema, modules);
  supportRequestMetadata();
  return t;
}

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";

const resolveDependency = createRequire(resolve("package.json")).resolve;
const convexCli = resolve(dirname(resolveDependency("convex/package.json")), "bin/main.js");

export function assertAnonymousLoopbackConvex() {
  const env = parseEnv(readFileSync(".env.local", "utf8"));
  const endpoint = new URL(env.NEXT_PUBLIC_CONVEX_URL ?? "");
  const overrides = [
    "CONVEX_DEPLOY_KEY", "CONVEX_DEPLOYMENT_TOKEN", "CONVEX_SELF_HOSTED_URL",
    "CONVEX_SELF_HOSTED_ADMIN_KEY", "CONVEX_URL",
  ];
  if (
    !env.CONVEX_DEPLOYMENT?.startsWith("anonymous:") ||
    endpoint.origin !== process.env.NEXT_PUBLIC_CONVEX_URL ||
    endpoint.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(endpoint.hostname) ||
    process.env.CONVEX_DEPLOYMENT ||
    overrides.some((key) => process.env[key] || env[key])
  ) {
    throw new Error("Test setup requires an anonymous loopback Convex deployment.");
  }
}

export function runLocalConvex(args: string[], input?: string) {
  assertAnonymousLoopbackConvex();
  return execFileSync(process.execPath, [convexCli, ...args], { encoding: "utf8", input });
}

export function readLocalCountryUsers(): Array<{ _id: string; email: string; authSubject: string }> {
  return JSON.parse(runLocalConvex(["data", "countryUsers", "--format", "jsonArray"]));
}

/** Most recent development-outbox email sent to `to` (see EMAIL_DEV_OUTBOX). */
export function readLatestEmail(to: string): { subject: string; text: string } | undefined {
  const rows: Array<{ to: string; subject: string; text: string }> = JSON.parse(
    runLocalConvex(["data", "devEmailOutbox", "--format", "jsonArray", "--limit", "200", "--order", "desc"]),
  );
  return rows.find((row) => row.to === to);
}

/** The code from the most recent sign-in, confirmation or reset email. */
export function readLatestEmailCode(to: string): string {
  const code = readLatestEmail(to)?.text.split("\n")[2];
  if (!code || !/^[A-F0-9]{10}$/.test(code)) throw new Error(`No email code was sent to ${to}.`);
  return code;
}

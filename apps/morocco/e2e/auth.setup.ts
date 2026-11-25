import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, test as setup } from "@playwright/test";

import { adminEmail, registerProvider } from "./fixtures";

setup("provision a synthetic administrator", async ({ page }) => {
  const env = parseEnv(readFileSync(".env.local", "utf8"));
  const endpoint = new URL(env.NEXT_PUBLIC_CONVEX_URL ?? "");
  if (
    !env.CONVEX_DEPLOYMENT?.startsWith("anonymous:") ||
    endpoint.origin !== process.env.NEXT_PUBLIC_CONVEX_URL ||
    endpoint.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(endpoint.hostname) ||
    process.env.CONVEX_DEPLOYMENT ||
    process.env.CONVEX_DEPLOY_KEY ||
    process.env.CONVEX_SELF_HOSTED_URL ||
    process.env.CONVEX_SELF_HOSTED_ADMIN_KEY
  ) {
    throw new Error("Test setup requires an anonymous loopback Convex deployment.");
  }

  await registerProvider(page, adminEmail);
  await page.goto("/en/espace/compte");
  await expect(page.getByLabel("Display Name")).toBeVisible();

  const users: Array<{ email: string; authSubject: string }> = JSON.parse(
    execFileSync("pnpm", ["exec", "convex", "data", "countryUsers", "--format", "jsonArray"], { encoding: "utf8" }),
  );
  const user = users.find(({ email }) => email === adminEmail);
  if (!user) throw new Error("The test administrator was not provisioned.");

  execFileSync("pnpm", ["exec", "convex", "env", "set", "EXPECTED_INITIAL_OWNER_AUTH_SUBJECT"], {
    input: user.authSubject,
  });
  execFileSync("pnpm", [
    "exec", "convex", "run", "authorization/admin:bootstrapPlatformOwner",
    JSON.stringify({ authSubject: user.authSubject }),
  ]);
  execFileSync("pnpm", ["exec", "convex", "env", "remove", "EXPECTED_INITIAL_OWNER_AUTH_SUBJECT"]);
});

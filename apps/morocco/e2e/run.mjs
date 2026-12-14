import { execFileSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

const protectedPaths = [".env.local", ".env", ".convex"];
const deploymentKeys = [
  "CONVEX_DEPLOYMENT",
  "CONVEX_DEPLOY_KEY",
  "CONVEX_DEPLOYMENT_TOKEN",
  "CONVEX_SELF_HOSTED_URL",
  "CONVEX_SELF_HOSTED_ADMIN_KEY",
  "CONVEX_URL",
  "NEXT_PUBLIC_CONVEX_URL",
  "NEXT_PUBLIC_CONVEX_SITE_URL",
];

function run(args, options = {}) {
  execFileSync("pnpm", args, { stdio: "inherit", ...options });
}

function localOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("Browser tests require a loopback Convex deployment.");
  }
  return url.origin;
}

if (process.argv[2] === "--local-backend-ready") {
  const resultPath = process.env.MOROCCO_E2E_RESULT_PATH;
  if (!resultPath) throw new Error("Run browser tests through the test:e2e command.");
  const env = parseEnv(readFileSync(".env.local", "utf8"));
  // The start child runs only after the CLI has loaded the real schema and functions.
  if (!env.CONVEX_DEPLOYMENT?.startsWith("anonymous:") || deploymentKeys.some((key) => process.env[key])) {
    throw new Error("Browser tests require an anonymous Convex deployment.");
  }
  const convexUrl = localOrigin(env.NEXT_PUBLIC_CONVEX_URL);
  const convexSiteUrl = localOrigin(env.NEXT_PUBLIC_CONVEX_SITE_URL);
  const siteUrl = "http://localhost:3100";
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwks = JSON.stringify({ keys: [{ use: "sig", ...publicKey.export({ format: "jwk" }) }] });

  function setConvexEnv(name, value) {
    run(["exec", "convex", "env", "set", name], {
      input: value,
      stdio: ["pipe", "inherit", "inherit"],
    });
  }

  setConvexEnv("JWT_PRIVATE_KEY", privateKey.export({ type: "pkcs8", format: "pem" }).trimEnd().replaceAll("\n", " "));
  setConvexEnv("JWKS", jwks);
  setConvexEnv("SITE_URL", siteUrl);
  // Store email in devEmailOutbox so tests can read sign-in codes and links.
  setConvexEnv("EMAIL_DEV_OUTBOX", "enabled");
  run(["exec", "convex", "run", "authorization/seed:seedAuthorization"]);

  const appEnv = {
    ...process.env,
    NEXT_PUBLIC_CONVEX_URL: convexUrl,
    NEXT_PUBLIC_CONVEX_SITE_URL: convexSiteUrl,
    NEXT_PUBLIC_SITE_URL: siteUrl,
  };
  run(["build"], { env: appEnv });
  run(["exec", "playwright", "test"], { env: appEnv });
  writeFileSync(resultPath, "passed");
} else {
  if (protectedPaths.some(existsSync) || deploymentKeys.some((key) => process.env[key])) {
    throw new Error("Run browser tests from a clean Morocco worktree without local Convex configuration.");
  }

  const resultsDir = mkdtempSync(join(tmpdir(), "morocco-e2e-"));
  const resultPath = join(resultsDir, "status");
  try {
    run([
      "exec", "convex", "dev", "--once", "--codegen", "disable", "--typecheck", "disable",
      "--tail-logs", "disable", "--start", "node e2e/run.mjs --local-backend-ready",
    ], { env: { ...process.env, CONVEX_AGENT_MODE: "anonymous", MOROCCO_E2E_RESULT_PATH: resultPath } });
    // Convex can exit successfully even when the --start child failed.
    if (!existsSync(resultPath)) {
      throw new Error("The browser suite did not complete successfully.");
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    rmSync(".env.local", { force: true });
    rmSync(".convex", { recursive: true, force: true });
    rmSync(resultsDir, { recursive: true, force: true });
  }
}

import { expect, test as setup } from "@playwright/test";

import { adminEmail, registerProvider } from "./fixtures";
import { assertAnonymousLoopbackConvex, readLocalCountryUsers, runLocalConvex } from "./local-convex";

setup("provision a synthetic administrator", async ({ page }) => {
  assertAnonymousLoopbackConvex();

  await registerProvider(page, adminEmail);
  await expect(page.getByLabel("Display Name")).toBeVisible();

  const user = readLocalCountryUsers().find(({ email }) => email === adminEmail);
  if (!user) throw new Error("The test administrator was not provisioned.");

  runLocalConvex(["env", "set", "EXPECTED_INITIAL_OWNER_AUTH_SUBJECT"], user.authSubject);
  runLocalConvex([
    "run", "authorization/admin:bootstrapPlatformOwner",
    JSON.stringify({ authSubject: user.authSubject }),
  ]);
  runLocalConvex(["env", "remove", "EXPECTED_INITIAL_OWNER_AUTH_SUBJECT"]);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildAdminNavigation } from "./admin-navigation.ts";

describe("Admin navigation", () => {
  it("adds Companies when inventory read is granted", () => {
    const groups = buildAdminNavigation(["admin.providers.review"]);
    const platform = groups.find((group) => group.key === "platform");
    assert.deepEqual(
      platform?.items.map((item) => item.key),
      ["professionals", "companies"],
    );
  });

  it("keeps Professionals for publish-only Admins without Companies", () => {
    const groups = buildAdminNavigation(["professionals.publish"]);
    const platform = groups.find((group) => group.key === "platform");
    assert.deepEqual(
      platform?.items.map((item) => item.key),
      ["professionals"],
    );
  });

  it("shows only authorized configuration modules", () => {
    const groups = buildAdminNavigation(["taxonomy.manage"]);
    assert.deepEqual(groups, [
      {
        key: "configuration",
        items: [
          {
            key: "taxonomies",
            href: "/espace/admin/taxonomies",
            permission: "taxonomy.manage",
          },
        ],
      },
    ]);
  });

  it("requires both owner security permissions for Roles & permissions", () => {
    for (const permissionKeys of [
      ["platform.roles.manage"],
      ["platform.permissions.manage"],
    ]) {
      const security = buildAdminNavigation(permissionKeys).find(
        (group) => group.key === "security",
      );
      assert.equal(security, undefined);
    }

    const security = buildAdminNavigation([
      "platform.roles.manage",
      "platform.permissions.manage",
    ]).find((group) => group.key === "security");
    assert.deepEqual(security?.items, [
      {
        key: "roles",
        href: "/espace/admin/roles",
        allOfPermissions: [
          "platform.roles.manage",
          "platform.permissions.manage",
        ],
      },
    ]);
  });

  it("shows Audit only with the exact audit read permission", () => {
    const security = buildAdminNavigation(["platform.audit.read"]).find(
      (group) => group.key === "security",
    );
    assert.deepEqual(security?.items, [
      {
        key: "audit",
        href: "/espace/admin/audit",
        permission: "platform.audit.read",
      },
    ]);
  });
});

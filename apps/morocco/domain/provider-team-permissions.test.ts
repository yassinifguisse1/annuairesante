import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS,
  canAccessCompanyCrm,
  canAccessCompanyWorkspace,
  canAccessProfessionalWorkspace,
  canManageAllCompanyLeads,
  canManageTargetCompanyMember,
  canManageTargetProfessionalMember,
  getCompanyCrmScope,
  hasCompanyPermission,
  hasProfessionalPermission,
  isCustomCompanyPermissions,
  isCustomProfessionalPermissions,
  normalizeCompanyPermissions,
  normalizeProfessionalPermissions,
  resolveCompanyPermissions,
  resolveProfessionalPermissions,
} from "./provider-team-permissions.ts";

describe("provider team permissions", () => {
  it("normalizes duplicates, order, and implied permissions", () => {
    assert.deepEqual(
      normalizeProfessionalPermissions(["team.manage", "leads.manage", "team.manage"]),
      ["leads.manage", "team.view", "team.manage"],
    );
    assert.deepEqual(
      normalizeCompanyPermissions(["leads.assigned", "leads.manage", "team.manage"]),
      ["leads.manage", "team.view", "team.manage"],
    );
  });

  it("resolves owner to full access and legacy rows to their role presets", () => {
    assert.deepEqual(
      resolveProfessionalPermissions("owner", []),
      [...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.owner],
    );
    assert.deepEqual(
      resolveProfessionalPermissions("secretary"),
      ["leads.manage", "team.view"],
    );
    assert.deepEqual(
      resolveProfessionalPermissions("editor"),
      ["listing.edit", "listing.submit"],
    );
    assert.deepEqual(
      resolveCompanyPermissions("owner", []),
      [...DEFAULT_COMPANY_ROLE_PERMISSIONS.owner],
    );
    assert.deepEqual(
      resolveCompanyPermissions("sales"),
      ["leads.assigned"],
    );
    assert.deepEqual(resolveCompanyPermissions("staff"), []);
  });

  it("detects custom permissions and evaluates capabilities accurately", () => {
    assert.equal(
      isCustomProfessionalPermissions("secretary", ["leads.manage", "team.view"]),
      false,
    );
    assert.equal(
      isCustomProfessionalPermissions("secretary", ["listing.edit", "leads.manage", "team.view"]),
      true,
    );
    assert.equal(isCustomProfessionalPermissions("owner", []), false);

    assert.equal(
      isCustomCompanyPermissions("sales", ["leads.assigned"]),
      false,
    );
    assert.equal(
      isCustomCompanyPermissions("sales", ["listing.edit", "leads.assigned"]),
      true,
    );

    const secretary = { role: "secretary" as const };
    assert.equal(canAccessProfessionalWorkspace(secretary), false);
    assert.equal(hasProfessionalPermission(secretary, "leads.manage"), true);
    assert.equal(hasProfessionalPermission(secretary, "team.view"), true);
    assert.equal(hasProfessionalPermission(secretary, "team.manage"), false);

    const upgradedSales = {
      role: "sales" as const,
      permissions: ["listing.edit", "leads.manage"] as const,
    };
    assert.equal(canAccessCompanyWorkspace(upgradedSales), true);
    assert.equal(canAccessCompanyCrm(upgradedSales), true);
    assert.equal(canManageAllCompanyLeads(upgradedSales), true);
    assert.equal(hasCompanyPermission(upgradedSales, "leads.assigned"), true);
    assert.equal(getCompanyCrmScope(upgradedSales), "all");
  });

  it("prevents non-owner team managers from editing owners, peers, or themselves", () => {
    const owner = { membershipId: "m-owner", role: "owner" as const };
    const teamManager = {
      membershipId: "m-tm",
      role: "manager" as const,
      permissions: ["listing.edit", "team.manage"] as const,
    };
    const peerTeamManager = {
      membershipId: "m-tm-2",
      role: "secretary" as const,
      permissions: ["leads.manage", "team.manage"] as const,
    };
    const regularSecretary = {
      membershipId: "m-sec",
      role: "secretary" as const,
    };

    assert.equal(canManageTargetProfessionalMember(owner, owner), true);
    assert.equal(canManageTargetProfessionalMember(owner, teamManager), true);
    assert.equal(canManageTargetProfessionalMember(teamManager, regularSecretary), true);
    assert.equal(canManageTargetProfessionalMember(teamManager, owner), false);
    assert.equal(canManageTargetProfessionalMember(teamManager, peerTeamManager), false);
    assert.equal(canManageTargetProfessionalMember(teamManager, teamManager), false);

    const companyOwner = { membershipId: "c-owner", role: "owner" as const };
    const companyTeamManager = {
      membershipId: "c-tm",
      role: "manager" as const,
      permissions: ["team.manage"] as const,
    };
    const companySales = { membershipId: "c-sales", role: "sales" as const };

    assert.equal(canManageTargetCompanyMember(companyOwner, companyTeamManager), true);
    assert.equal(canManageTargetCompanyMember(companyTeamManager, companySales), true);
    assert.equal(canManageTargetCompanyMember(companyTeamManager, companyOwner), false);
    assert.equal(canManageTargetCompanyMember(companyTeamManager, companyTeamManager), false);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCompanyOverviewModel } from "./company-overview.ts";

const counts = {
  categories: 2,
  services: 4,
  equipment: 3,
  branches: 1,
  serviceAreas: 5,
  contacts: 2,
};

describe("company overview presentation model", () => {
  it("derives truthful completion, next work, and all business presence counts", () => {
    const model = buildCompanyOverviewModel({
      checklist: [
        { id: "profile", done: true },
        { id: "category", done: true },
        { id: "offer", done: false },
        { id: "contact", done: false },
        { id: "place", done: true },
      ],
      counts,
      profileStatus: "draft",
      verificationStatus: "unverified",
      membershipRole: "owner",
    });

    assert.equal(model.completionPercent, 60);
    assert.equal(model.completedItems, 3);
    assert.equal(model.totalItems, 5);
    assert.deepEqual(model.incompleteItems, [
      { id: "offer", section: "services" },
      { id: "contact", section: "contacts" },
    ]);
    assert.equal(model.nextSection, "services");
    assert.deepEqual(
      model.presence.map(({ id, count }) => [id, count]),
      [
        ["categories", 2],
        ["services", 4],
        ["equipment", 3],
        ["branches", 1],
        ["serviceAreas", 5],
        ["contacts", 2],
      ],
    );
  });

  it("models completed and published Companies without invented signals", () => {
    const model = buildCompanyOverviewModel({
      checklist: [
        { id: "profile", done: true },
        { id: "category", done: true },
        { id: "offer", done: true },
        { id: "contact", done: true },
        { id: "place", done: true },
      ],
      counts,
      profileStatus: "published",
      verificationStatus: "company_verified",
      membershipRole: "manager",
    });

    assert.equal(model.completionPercent, 100);
    assert.equal(model.isComplete, true);
    assert.equal(model.nextSection, null);
    assert.equal(model.canSubmitForReview, false);
    assert.equal(model.canWithdrawFromReview, false);
    assert.deepEqual(Object.keys(model).filter((key) => /revenue|trend|score|conversion/i.test(key)), []);
  });

  it("keeps status actions and CRM visibility role-aware", () => {
    const create = (membershipRole: "owner" | "manager" | "sales" | "staff") =>
      buildCompanyOverviewModel({
        checklist: [{ id: "profile", done: false }],
        counts,
        profileStatus: "draft",
        verificationStatus: "identity_verified",
        membershipRole,
      });

    assert.equal(create("owner").canSubmitForReview, true);
    assert.equal(create("manager").canSubmitForReview, true);
    assert.equal(create("sales").canSubmitForReview, false);
    assert.equal(create("staff").canSubmitForReview, false);
    assert.equal(create("sales").canAccessCrm, true);
    assert.equal(create("staff").canAccessCrm, false);

    const pending = buildCompanyOverviewModel({
      checklist: [],
      counts,
      profileStatus: "pending_review",
      verificationStatus: "unverified",
      membershipRole: "owner",
    });
    assert.equal(pending.canWithdrawFromReview, true);
  });
});

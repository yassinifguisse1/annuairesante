import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { projectRecentAdminLeads } from "./admin-overview.ts";

describe("Admin overview data projection", () => {
  it("allow-lists privacy-safe Lead fields", () => {
    const leads = projectRecentAdminLeads({
      page: [{
        id: "lead-1",
        targetType: "company",
        provider: { displayName: "Care Company", slug: "care-company" },
        status: "new",
        source: "company_profile",
        createdAt: 1_700_000_000_000,
        message: "must never be projected",
        email: "lead@example.com",
        phone: "+212600000000",
        internalNote: "private note",
      }],
    });

    assert.deepEqual(leads, [{
      id: "lead-1",
      targetType: "company",
      provider: { displayName: "Care Company", slug: "care-company" },
      status: "new",
      source: "company_profile",
      createdAt: 1_700_000_000_000,
    }]);
    const serialized = JSON.stringify(leads);
    for (const value of ["must never be projected", "lead@example.com", "+212600000000", "private note"]) {
      assert.equal(serialized.includes(value), false);
    }
  });

  it("returns an explicit empty list when Lead oversight is unavailable", () => {
    assert.deepEqual(projectRecentAdminLeads(undefined), []);
    assert.deepEqual(projectRecentAdminLeads(null), []);
  });

  it("ships complete analytics copy in English, French, and Arabic", () => {
    for (const locale of ["en", "fr", "ar"] as const) {
      const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8")) as {
        workspace: { admin: { dashboard: Record<string, unknown> } };
      };
      const dashboard = messages.workspace.admin.dashboard;
      for (const key of ["rangeLabel", "ranges", "kpis", "kpiCaptions", "providerGrowthTitle", "totalProviders", "createdInPeriod", "providerCompositionTitle", "publishedProviders", "verifiedProviders", "leadActivityTitle", "providerHealthTitle", "publishedRate", "publishedRatio", "pipelineTitle"]) {
        assert.notEqual(dashboard[key], undefined, `${locale} is missing admin.dashboard.${key}`);
      }
    }
  });
});

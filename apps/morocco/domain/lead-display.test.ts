import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  LEAD_SOURCE_KEYS,
  LEAD_STATUS_FILTERS,
  LEAD_STATUS_KEYS,
  leadRouteHref,
  leadSourceLabelKey,
  leadStatusLabelKey,
  resolveLeadRouteSelection,
  resolveLeadStatusFilter,
} from "./lead-display.ts";

function messages(locale: "en" | "fr" | "ar") {
  return JSON.parse(
    readFileSync(
      new URL(`../messages/${locale}.json`, import.meta.url),
      "utf8",
    ),
  ) as {
    leadsInbox: {
      status: Record<string, string>;
      source: Record<string, string>;
      heading: string;
      emptyTitle: string;
      [key: string]: unknown;
    };
    provider: { nav: { leads: string } };
  };
}

describe("Lead inbox display model", () => {
  it("accepts only stable URL status filters", () => {
    assert.equal(resolveLeadStatusFilter(undefined), "all");
    assert.equal(resolveLeadStatusFilter("won"), "won");
    assert.equal(resolveLeadStatusFilter(["contacted", "lost"]), "contacted");
    assert.equal(resolveLeadStatusFilter("forged"), "all");
    assert.deepEqual(LEAD_STATUS_FILTERS, ["all", ...LEAD_STATUS_KEYS, "spam"]);
    assert.equal(resolveLeadStatusFilter("spam"), "spam");
  });

  it("preserves only safe stage and view selections for list and detail links", () => {
    const route = "/espace/entreprise/company-slug/leads";
    const searchParams = {
      view: ["pipeline", "unexpected"],
      status: ["qualified", "lost"],
      search: "private contact name",
    };
    const selection = resolveLeadRouteSelection(searchParams);
    assert.deepEqual(selection, { view: "pipeline", statusFilter: "qualified" });
    assert.equal(leadRouteHref(route, selection), route + "?view=pipeline&status=qualified");
    assert.equal(
      leadRouteHref(route + "/lead-id", selection),
      route + "/lead-id?view=pipeline&status=qualified",
    );
    assert.equal(
      leadRouteHref(route, resolveLeadRouteSelection({ view: "unexpected", status: "forged" })),
      route,
    );
  });

  it("preserves valid assignment filters when switching views and opening Lead Detail", () => {
    const route = "/espace/entreprise/company-slug/leads";
    const filtered = resolveLeadRouteSelection({ scope: ["mine", "all"], view: "pipeline", status: "new" });
    assert.equal(leadRouteHref(route, filtered), route + "?view=pipeline&status=new&scope=mine");
    assert.equal(leadRouteHref(route + "/lead-id", filtered), route + "/lead-id?view=pipeline&status=new&scope=mine");
    assert.equal(leadRouteHref(route, resolveLeadRouteSelection({ scope: "unassigned" })), route + "?scope=unassigned");
    assert.equal(leadRouteHref(route, resolveLeadRouteSelection({ scope: "all" })), route);
    assert.equal(leadRouteHref(route, resolveLeadRouteSelection({ scope: "other-person" })), route);
  });

  it("provides complete localized status, source, navigation and empty-state copy", () => {
    for (const locale of ["en", "fr", "ar"] as const) {
      const catalog = messages(locale);
      assert.ok(catalog.provider.nav.leads.length > 0);
      assert.ok(catalog.leadsInbox.heading.length > 0);
      assert.ok(catalog.leadsInbox.emptyTitle.length > 0);
      for (const key of [
        "views", "viewInbox", "viewPipeline", "searchLabel", "searchPlaceholder",
        "clearSearch", "emptySearchTitle", "emptySearchDescription", "emptyStage",
        "pipelineLabel", "cappedCount", "statusMoved",
      ]) {
        const copy = catalog.leadsInbox[key];
        assert.ok(typeof copy === "string" && copy.trim().length > 0, locale + ": " + key);
      }
      for (const status of LEAD_STATUS_KEYS) {
        assert.ok(catalog.leadsInbox.status[status]?.length > 0);
        assert.equal(leadStatusLabelKey(status), `status.${status}`);
      }
      for (const source of LEAD_SOURCE_KEYS) {
        assert.ok(catalog.leadsInbox.source[source]?.length > 0);
        assert.equal(leadSourceLabelKey(source), `source.${source}`);
      }
    }
  });

  it("uses neutral defensive label fallbacks", () => {
    assert.equal(leadStatusLabelKey("future_status"), "status.new");
    assert.equal(leadSourceLabelKey("future_source"), "source.other");
  });

  it("keeps Lead message rendering on the plain-text React path", () => {
    const detailSource = readFileSync(
      new URL(
        "../components/workspace/leads/lead-detail-view.tsx",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(detailSource, /\{lead\.message\}/);
    assert.doesNotMatch(detailSource, /dangerouslySetInnerHTML|innerHTML/);
  });
});

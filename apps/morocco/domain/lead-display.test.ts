import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  LEAD_SOURCE_KEYS,
  LEAD_STATUS_FILTERS,
  LEAD_STATUS_KEYS,
  MANUAL_LEAD_SOURCE_KEYS,
  leadRouteHref,
  leadSourceLabelKey,
  leadStatusLabelKey,
  resolveLeadExportFilters,
  resolveLeadRouteSelection,
  resolveLeadStatusFilter,
} from "./lead-display.ts";
import {
  buildCsv,
  buildLeadExportFilename,
  buildLeadsCsv,
  CSV_UTF8_BOM,
  escapeCsvCell,
  neutralizeCsvFormula,
} from "../lib/lead-csv.ts";
import {
  buildMailtoTemplateUrl,
  buildWhatsAppTemplateUrl,
  getLeadReplyTemplates,
  LEAD_REPLY_TEMPLATE_IDS,
  renderLeadReplyTemplate,
} from "../lib/lead-templates.ts";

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
    assert.equal(leadRouteHref(route, resolveLeadRouteSelection({ subject: "equipment", status: "new" })), route + "?status=new&subject=equipment");
    assert.equal(leadRouteHref(route, resolveLeadRouteSelection({ subject: "forged" })), route);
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
      assert.deepEqual(MANUAL_LEAD_SOURCE_KEYS, ["manual_phone", "manual_walk_in"]);
      assert.ok(LEAD_SOURCE_KEYS.includes("manual_phone"));
      assert.ok(LEAD_SOURCE_KEYS.includes("manual_walk_in"));
      assert.equal(leadSourceLabelKey("manual_phone"), "source.manual_phone");
      assert.equal(leadSourceLabelKey("manual_walk_in"), "source.manual_walk_in");
    }
  });

  it("uses neutral defensive label fallbacks", () => {
    assert.equal(leadStatusLabelKey("future_status"), "status.new");
    assert.equal(leadSourceLabelKey("future_source"), "source.other");
  });

  it("maps inbox status filters to export query filters without leaking normal leads on the Spam tab", () => {
    assert.deepEqual(resolveLeadExportFilters("all"), {});
    assert.deepEqual(resolveLeadExportFilters("spam"), { spamOnly: true });
    assert.deepEqual(resolveLeadExportFilters("new"), { status: "new" });
    assert.deepEqual(resolveLeadExportFilters("won"), { status: "won" });

    const exportButtonSource = readFileSync(
      new URL(
        "../components/workspace/leads/lead-export-button.tsx",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(exportButtonSource, /resolveLeadExportFilters\(statusFilter\)/);
    assert.doesNotMatch(exportButtonSource, /includeSpam/);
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

describe("Lead quick-reply templates", () => {
  it("renders all 3 templates across FR, AR, and EN with contact and provider names", () => {
    const params = { contactName: "Karima Benali", providerName: "Dr Amina Idrissi" };
    assert.deepEqual(LEAD_REPLY_TEMPLATE_IDS, [
      "confirm_receipt",
      "ask_availability",
      "invite_callback",
    ]);

    for (const locale of ["fr", "ar", "en"] as const) {
      const templates = getLeadReplyTemplates(locale, params);
      assert.equal(templates.length, 3);
      for (const template of templates) {
        assert.ok(template.subject.includes(params.providerName));
        assert.ok(template.body.includes(params.contactName));
        assert.ok(template.body.includes(params.providerName));
      }
    }

    const fr = renderLeadReplyTemplate("confirm_receipt", "fr", params);
    const en = renderLeadReplyTemplate("confirm_receipt", "en", params);
    const ar = renderLeadReplyTemplate("confirm_receipt", "ar", params);
    assert.match(fr.body, /^Bonjour Karima Benali,/);
    assert.match(en.body, /^Hello Karima Benali,/);
    assert.match(ar.body, /^مرحباً Karima Benali،/);
    assert.notEqual(fr.subject, en.subject);
    assert.notEqual(fr.body, en.body);
  });

  it("builds safe WhatsApp and mailto template URLs", () => {
    assert.equal(
      buildWhatsAppTemplateUrl("+212661234567", "Bonjour Karima,\nMerci !"),
      "https://wa.me/212661234567?text=Bonjour%20Karima%2C%0AMerci%20!",
    );
    assert.equal(
      buildWhatsAppTemplateUrl("+212661234567", "   "),
      "https://wa.me/212661234567",
    );
    assert.equal(buildWhatsAppTemplateUrl("0661234567", "Bonjour"), null);

    assert.equal(
      buildMailtoTemplateUrl(
        "karima@example.ma",
        "Confirmation — Dr Idrissi",
        "Bonjour Karima,\nMerci.",
      ),
      "mailto:karima@example.ma?subject=Confirmation%20%E2%80%94%20Dr%20Idrissi&body=Bonjour%20Karima%2C%0AMerci.",
    );
    assert.equal(buildMailtoTemplateUrl("karima@example.ma", "", ""), "mailto:karima@example.ma");
    assert.equal(buildMailtoTemplateUrl("invalid-email", "Hi", "Body"), null);
    assert.equal(buildMailtoTemplateUrl("bad email@example.ma", "Hi", "Body"), null);
  });
});

describe("Lead CSV export builder", () => {
  it("neutralizes spreadsheet formula injection triggers", () => {
    for (const dangerous of [
      "=CMD|' /C calc'!A0",
      "+212661234567",
      "-1+1",
      "@SUM(1+1)",
      "\t=1+1",
      "\r=1+1",
    ]) {
      assert.equal(neutralizeCsvFormula(dangerous), `'${dangerous}`);
    }
    assert.equal(neutralizeCsvFormula("Karima Benali"), "Karima Benali");
    assert.equal(neutralizeCsvFormula("فاطمة الزهراء"), "فاطمة الزهراء");
  });

  it("escapes RFC-4180 delimiters, quotes, and newlines with formula neutralization", () => {
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell(undefined), "");
    assert.equal(escapeCsvCell(""), "");
    assert.equal(escapeCsvCell("Simple text"), "Simple text");
    assert.equal(escapeCsvCell("Casablanca, Maroc"), '"Casablanca, Maroc"');
    assert.equal(escapeCsvCell('Said "urgent"'), '"Said ""urgent"""');
    assert.equal(escapeCsvCell("Line 1\nLine 2"), '"Line 1\nLine 2"');
    assert.equal(escapeCsvCell('=HYPERLINK("http://evil","click")'), '"\'=HYPERLINK(""http://evil"",""click"")"');
    assert.equal(escapeCsvCell("+212661234567"), "'+212661234567");
  });

  it("prepends UTF-8 BOM and preserves French accents and Arabic text", () => {
    const csv = buildCsv(["Nom", "Message"], [["Élodie", "مرحباً، أحتاج موعداً"]]);
    assert.ok(csv.startsWith(CSV_UTF8_BOM));
    assert.equal(csv, `${CSV_UTF8_BOM}Nom,Message\r\nÉlodie,مرحباً، أحتاج موعداً`);
  });

  it("builds a complete leads CSV with CRLF lines and safe export filenames", () => {
    const csv = buildLeadsCsv(
      [
        {
          contactName: "Élodie Martin",
          contactEmail: "elodie@example.ma",
          contactPhone: "+212661234567",
          status: "new",
          source: "manual_phone",
          message: 'Demande urgente, "soins à domicile"\nMerci',
          serviceName: "Soins infirmiers",
          equipmentName: null,
          cityName: "الرباط",
          createdAt: Date.UTC(2026, 4, 10, 9, 30),
          updatedAt: Date.UTC(2026, 4, 10, 10, 0),
        },
        {
          contactName: "=2+2",
          contactEmail: null,
          contactPhone: null,
          status: "contacted",
          source: "manual_walk_in",
          message: "@alert",
          serviceName: null,
          equipmentName: "Fauteuil X200",
          cityName: null,
          createdAt: Date.UTC(2026, 4, 11, 8, 0),
          updatedAt: Date.UTC(2026, 4, 11, 8, 0),
        },
      ],
      {
        formatStatus: (status) => `STATUS:${status}`,
        formatSource: (source) => `SOURCE:${source}`,
      },
    );

    assert.ok(csv.startsWith(CSV_UTF8_BOM));
    const body = csv.slice(CSV_UTF8_BOM.length);
    assert.ok(body.includes("'+212661234567"));
    assert.ok(body.includes("'=2+2"));
    assert.ok(body.includes("'@alert"));
    assert.ok(body.includes('"Demande urgente, ""soins à domicile""\nMerci"'));
    assert.ok(body.includes("STATUS:new,SOURCE:manual_phone"));
    assert.ok(body.includes("الرباط"));
    assert.ok(body.includes("Fauteuil X200"));
    assert.equal(
      buildLeadExportFilename("Dr Élodie — Clinique Santé", new Date("2026-05-10T12:00:00Z")),
      "leads-dr-elodie-clinique-sante-2026-05-10.csv",
    );
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LISTING_IMPORT_MAX_ROWS,
  findInFileDuplicates,
  listingImportTemplate,
  listingNameKey,
  normalizeListingImportPhone,
  parseCsv,
  readListingImportFile,
  validateListingImportRow,
} from "./listing-import.ts";

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, embedded newlines, CRLF and a BOM", () => {
    assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n"multi\nline",z\n'), [
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["multi\nline", "z"],
    ]);
  });

  it("detects semicolon-separated files and skips blank lines", () => {
    assert.deepEqual(parseCsv("a;b\n\n1;2"), [["a", "b"], ["1", "2"]]);
  });
});

describe("readListingImportFile", () => {
  it("keys rows by known columns and numbers them like a spreadsheet", () => {
    const { rows, error } = readListingImportFile("company", "Slug,Display Name,category,city,extra\nclinique-a,Clinique A,clinique,casablanca,ignored\n");
    assert.equal(error, null);
    assert.deepEqual(rows, [{
      rowNumber: 2,
      values: { slug: "clinique-a", display_name: "Clinique A", category: "clinique", city: "casablanca" },
    }]);
  });

  it("reports empty files, missing required columns and oversized files", () => {
    assert.deepEqual(readListingImportFile("company", "slug\n").error, { code: "empty_file" });
    assert.deepEqual(readListingImportFile("professional", "slug,display_name\na,b\n").error, {
      code: "missing_columns",
      columns: ["profession", "city"],
    });
    const header = listingImportTemplate("company");
    const body = "a,b,c,d\n".repeat(LISTING_IMPORT_MAX_ROWS + 1);
    assert.equal(readListingImportFile("company", header + body).error?.code, "too_many_rows");
  });
});

describe("normalizeListingImportPhone", () => {
  it("normalizes national, 00 and spaced numbers to the Country prefix", () => {
    assert.deepEqual(normalizeListingImportPhone("06 12 34 56 78", "+212"), { ok: true, value: "+212612345678" });
    assert.deepEqual(normalizeListingImportPhone("00212-522-123456", "+212"), { ok: true, value: "+212522123456" });
    assert.deepEqual(normalizeListingImportPhone("+212 5 22 12 34 56", "+212"), { ok: true, value: "+212522123456" });
  });

  it("rejects malformed and foreign numbers", () => {
    assert.deepEqual(normalizeListingImportPhone("12345", "+212"), { ok: false, code: "invalid_phone" });
    assert.deepEqual(normalizeListingImportPhone("call me", "+212"), { ok: false, code: "invalid_phone" });
    assert.deepEqual(normalizeListingImportPhone("+33612345678", "+212"), { ok: false, code: "foreign_phone" });
  });
});

describe("listingNameKey", () => {
  it("ignores case, accents, punctuation and courtesy titles", () => {
    assert.equal(listingNameKey("Dr. Amine  EL-Fassi"), "amine el fassi");
    assert.equal(listingNameKey("Clinique Les Orangers"), listingNameKey("clinique les orangers!"));
    assert.equal(listingNameKey("Pr Rachid Bénani"), "rachid benani");
  });
});

describe("validateListingImportRow", () => {
  const base = { slug: "dr-a", display_name: "Dr A", profession: "Medecin", city: "Casablanca" };

  it("returns a normalized row with lower-cased slugs and contacts", () => {
    const result = validateListingImportRow("professional", {
      rowNumber: 2,
      values: { ...base, phone: "0612345678", email: "a@example.ma", website: "https://example.ma", bio_fr: "Line 1\nLine 2" },
    }, "+212");
    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.normalized, {
      slug: "dr-a",
      displayName: "Dr A",
      nameKey: "a",
      citySlug: "casablanca",
      taxonomySlug: "medecin",
      phone: "+212612345678",
      email: "a@example.ma",
      website: "https://example.ma/",
      longTextFr: "Line 1\nLine 2",
    });
  });

  it("reports every problem with its column", () => {
    const result = validateListingImportRow("professional", {
      rowNumber: 3,
      values: { slug: "Bad Slug", display_name: "", profession: "x", city: "", phone: "abc", email: "nope", website: "javascript:alert(1)" },
    }, "+212");
    assert.equal(result.normalized, null);
    assert.deepEqual(result.issues.map((issue) => `${issue.code}:${issue.column}`), [
      "missing_value:display_name",
      "missing_value:city",
      "invalid_slug:slug",
      "invalid_phone:phone",
      "invalid_email:email",
      "invalid_website:website",
    ]);
  });

  it("parses the optional opening_hours column into the listing default hours", () => {
    const result = validateListingImportRow("company", {
      rowNumber: 2,
      values: {
        slug: "c", display_name: "C", category: "clinique", city: "rabat",
        opening_hours: "mon-fri 09:00-12:30,15:00-19:00; sat 09:00-13:00; sun closed",
      },
    }, "+212");
    assert.deepEqual(result.issues, []);
    const hours = result.normalized?.openingHours;
    assert.deepEqual(hours?.weekly.mon, { kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] });
    assert.deepEqual(hours?.weekly.sat, { kind: "intervals", intervals: [{ start: 540, end: 780 }] });
    assert.deepEqual(hours?.weekly.sun, { kind: "closed" });
  });

  it("rejects malformed, overlapping and after-midnight opening hours in the dry run", () => {
    for (const opening_hours of ["mon 9h-12h", "mon 09:00-13:00,12:00-14:00", "fri 20:00-02:00", "funday closed"]) {
      const result = validateListingImportRow("professional", { rowNumber: 2, values: { ...base, opening_hours } }, "+212");
      assert.equal(result.normalized, null, opening_hours);
      assert.deepEqual(result.issues, [{ code: "invalid_opening_hours", severity: "error", column: "opening_hours" }]);
    }
  });
});

describe("findInFileDuplicates", () => {
  it("blocks repeated slugs and warns on repeated names in a city", () => {
    const row = (rowNumber: number, slug: string, name: string) => ({
      rowNumber,
      normalized: validateListingImportRow("company", {
        rowNumber,
        values: { slug, display_name: name, category: "clinique", city: "rabat" },
      }, "+212").normalized,
    });
    const issues = findInFileDuplicates([row(2, "a", "Clinique A"), row(3, "a", "Other"), row(4, "b", "clinique a")]);
    assert.deepEqual(issues.get(3), [{ code: "duplicate_slug_in_file", severity: "error", column: "slug" }]);
    assert.deepEqual(issues.get(4), [{ code: "duplicate_name_in_file", severity: "warning", column: "display_name" }]);
    assert.equal(issues.has(2), false);
  });
});

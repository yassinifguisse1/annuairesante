import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toIntlLocale } from "./locales.ts";

function formatCurrency(value: number, locale: string): string {
  return new Intl.NumberFormat(toIntlLocale(locale), {
    style: "currency",
    currency: "MAD",
  }).format(value);
}

function formatPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(toIntlLocale(locale), {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(value);
}

describe("locale-aware formatting", () => {
  it("formats MAD without string concatenation", () => {
    const formatted = formatCurrency(150, "fr");
    assert.match(formatted, /150/);
    assert.match(formatted, /MAD|DH|د.م./);
  });

  it("formats percentages per locale", () => {
    assert.match(formatPercent(0.25, "fr"), /25/);
  });
});

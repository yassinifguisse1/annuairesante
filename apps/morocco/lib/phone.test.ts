import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isCountryPhoneNumber, normalizePhoneNumber, normalizeWebsiteUrl, whatsappLink } from "./phone.ts";

const prefix = "+212";

describe("normalizePhoneNumber", () => {
  for (const [typed, expected] of [
    ["0661234567", "+212661234567"],
    ["06 61 23 45 67", "+212661234567"],
    ["06.61.23.45.67", "+212661234567"],
    ["06-61-23-45-67", "+212661234567"],
    ["0522 12 34 56", "+212522123456"],
    ["+212 661 234 567", "+212661234567"],
    ["+212661234567", "+212661234567"],
    ["+212 (0)6 61 23 45 67", "+212661234567"],
    ["+212 0661234567", "+212661234567"],
    ["00212661234567", "+212661234567"],
    ["00 212 6 61 23 45 67", "+212661234567"],
    ["212661234567", "+212661234567"],
    ["  0661234567 ", "+212661234567"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["0033612345678", "+33612345678"],
  ] as const) {
    it(`reads ${JSON.stringify(typed)}`, () => {
      assert.equal(normalizePhoneNumber(typed, prefix), expected);
    });
  }

  for (const typed of ["", "   ", "abc", "06", "+0612345678", "661234567", "06612345678901234567", "+212 6x"]) {
    it(`refuses ${JSON.stringify(typed)}`, () => {
      assert.equal(normalizePhoneNumber(typed, prefix), null);
    });
  }

  it("uses the prefix it is given", () => {
    assert.equal(normalizePhoneNumber("0771234567", "+221"), "+221771234567");
  });

  it("enforces the national number length when the Country sets one", () => {
    const rules = { phonePrefix: prefix, nationalNumberLength: 9 };
    assert.equal(normalizePhoneNumber("06 12 34 56 78", rules), "+212612345678");
    assert.equal(normalizePhoneNumber("06123", rules), null);
    assert.equal(normalizePhoneNumber("+212 6123456789", rules), null);
    // Foreign numbers keep the generic E.164 rule.
    assert.equal(normalizePhoneNumber("+33 6 12 34 56 78", rules), "+33612345678");
    assert.equal(normalizePhoneNumber("06123", prefix), "+2126123");
  });

  it("tells country numbers apart", () => {
    assert.equal(isCountryPhoneNumber("+212661234567", prefix), true);
    assert.equal(isCountryPhoneNumber("+33612345678", prefix), false);
  });
});

describe("whatsappLink", () => {
  it("builds a wa.me link from E.164", () => {
    assert.equal(whatsappLink("+212661234567"), "https://wa.me/212661234567");
  });
  it("refuses a non E.164 value", () => {
    assert.equal(whatsappLink("0661234567"), null);
  });
});

describe("normalizeWebsiteUrl", () => {
  for (const [typed, expected] of [
    ["www.clinique.ma", "https://www.clinique.ma/"],
    ["clinique.ma/contact", "https://clinique.ma/contact"],
    ["clinique.ma:8080", "https://clinique.ma:8080/"],
    ["http://clinique.ma", "http://clinique.ma/"],
    ["https://clinique.ma/a?b=1", "https://clinique.ma/a?b=1"],
  ] as const) {
    it(`reads ${typed}`, () => assert.equal(normalizeWebsiteUrl(typed), expected));
  }
  for (const typed of ["", "javascript:alert(1)", "data:text/html,x", "ftp://x.ma", "https://u:p@x.ma", "clinique", "a b.ma"]) {
    it(`refuses ${JSON.stringify(typed)}`, () => assert.equal(normalizeWebsiteUrl(typed), null));
  }
});

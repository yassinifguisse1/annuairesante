import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { countLinks, detectLeadSpamSignals, hidesLeadFromProvider, resolveLeadSpamFilter } from "./lead-spam.ts";

const quiet = { honeypot: "", contactName: "Amina", message: "Bonjour, je souhaite un rendez-vous.", rates: [{ count: 1, limit: 30 }] };

describe("detectLeadSpamSignals", () => {
  it("finds nothing in an ordinary request", () => {
    assert.deepEqual(detectLeadSpamSignals(quiet), []);
  });

  it("flags a filled honeypot, link spam and high volume", () => {
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, honeypot: " x " }), ["honeypot"]);
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, message: "Voir https://a.example et www.b.example" }), ["links"]);
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, contactName: "cheap-pills.com" }), ["links"]);
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, rates: [{ count: 16, limit: 30 }] }), ["high_volume"]);
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, rates: [{ count: 15, limit: 30 }, { count: 4, limit: 5 }] }), ["high_volume"]);
  });

  it("allows one link in the message", () => {
    assert.equal(countLinks("Mon site: https://cabinet.example"), 1);
    assert.deepEqual(detectLeadSpamSignals({ ...quiet, message: "Mon dossier: https://drive.example/x" }), []);
  });
});

describe("lead spam visibility and filters", () => {
  it("hides only honeypot hits from Providers", () => {
    assert.equal(hidesLeadFromProvider(["honeypot", "links"]), true);
    assert.equal(hidesLeadFromProvider(["links", "high_volume"]), false);
  });

  it("defaults the admin filter to clean Leads", () => {
    assert.equal(resolveLeadSpamFilter("spam"), "spam");
    assert.equal(resolveLeadSpamFilter("junk"), "clean");
    assert.equal(resolveLeadSpamFilter(null), "clean");
  });
});

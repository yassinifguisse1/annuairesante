import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isLegalEmail,
  legalConfig,
  legalMailtoHref,
  listPlaceholderLegalFacts,
  placeholder,
  provided,
  resolveLegalDisplayMode,
  resolveLegalFact,
  type LegalConfig,
} from "./legal.ts";

describe("legal display mode", () => {
  it("treats only the Vercel production environment as production on Vercel", () => {
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "production", VERCEL_ENV: "production" }), "neutral");
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "production", VERCEL_ENV: "preview" }), "markers");
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "production", VERCEL_ENV: "development" }), "markers");
    assert.equal(
      resolveLegalDisplayMode({ NODE_ENV: "production", NEXT_PUBLIC_VERCEL_ENV: "production" }),
      "neutral",
    );
    assert.equal(
      resolveLegalDisplayMode({ NODE_ENV: "production", NEXT_PUBLIC_VERCEL_ENV: "preview" }),
      "markers",
    );
  });

  it("falls back to NODE_ENV off Vercel", () => {
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "development" }), "markers");
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "test" }), "markers");
    assert.equal(resolveLegalDisplayMode({ NODE_ENV: "production" }), "neutral");
    assert.equal(resolveLegalDisplayMode({}), "markers");
  });
});

describe("legal facts", () => {
  it("shows a marker outside production and omits placeholders in production", () => {
    assert.deepEqual(resolveLegalFact(placeholder, "markers"), { kind: "marker" });
    assert.deepEqual(resolveLegalFact(placeholder, "neutral"), { kind: "omitted" });
    assert.deepEqual(resolveLegalFact(provided("Exemple SARL"), "neutral"), {
      kind: "value",
      value: "Exemple SARL",
    });
    assert.deepEqual(resolveLegalFact(provided("Exemple SARL"), "markers"), {
      kind: "value",
      value: "Exemple SARL",
    });
  });

  it("builds a mailto link only for a provided, well-formed address", () => {
    assert.equal(legalMailtoHref(placeholder), null);
    assert.equal(legalMailtoHref(provided("not an email")), null);
    assert.equal(legalMailtoHref(provided("privacy@example.ma")), "mailto:privacy@example.ma");
    assert.equal(legalMailtoHref(provided(" privacy@example.ma ")), "mailto:privacy@example.ma");
    assert.equal(isLegalEmail("a@b"), false);
  });

  it("lists placeholders so the owner can see what is missing", () => {
    const partial: LegalConfig = { ...legalConfig, contactEmail: provided("contact@example.ma") };
    assert.equal(listPlaceholderLegalFacts(partial).includes("contactEmail"), false);
  });

  it("keeps every provided value well-formed (never a fake or empty value)", () => {
    for (const [key, fact] of Object.entries(legalConfig) as [keyof LegalConfig, LegalConfig[keyof LegalConfig]][]) {
      if (fact.status !== "provided") continue;
      if (typeof fact.value === "string") {
        assert.notEqual(fact.value.trim(), "", `${key} must not be empty`);
      } else {
        assert.notEqual(fact.value.reference.trim(), "", `${key} reference must not be empty`);
      }
    }
    for (const key of ["contactEmail", "dataRightsEmail"] as const) {
      const fact = legalConfig[key];
      if (fact.status === "provided") assert.ok(isLegalEmail(fact.value), `${key} must be an e-mail address`);
    }
  });
});

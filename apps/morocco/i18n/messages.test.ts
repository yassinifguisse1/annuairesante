import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const frMessages = JSON.parse(
  readFileSync(new URL("../messages/fr.json", import.meta.url), "utf8"),
) as {
  hero: { title: string };
  navigation: { professionals: string; medicalEquipment: string };
};
const arMessages = JSON.parse(
  readFileSync(new URL("../messages/ar.json", import.meta.url), "utf8"),
);
const enMessages = JSON.parse(
  readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"),
) as {
  hero: { title: string };
  navigation: { professionals: string; medicalEquipment: string };
};

function leafKeys(value: unknown, prefix = ""): string[] {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, nested]) => leafKeys(nested, prefix ? `${prefix}.${key}` : key),
    );
  }

  return prefix ? [prefix] : [];
}

describe("message catalogs", () => {
  it("keeps exact FR/AR/EN key parity", () => {
    const french = leafKeys(frMessages);
    const arabic = new Set(leafKeys(arMessages));
    const english = new Set(leafKeys(enMessages));

    assert.ok(french.length > 700);
    assert.deepEqual(
      french.filter((key) => !arabic.has(key)),
      [],
    );
    assert.deepEqual(
      french.filter((key) => !english.has(key)),
      [],
    );
    assert.deepEqual(
      [...english].filter((key) => !french.includes(key)),
      [],
    );
  });

  it("does not copy French UI strings into English", () => {
    assert.equal(
      enMessages.navigation.professionals,
      "Healthcare Professionals",
    );
    assert.equal(enMessages.navigation.medicalEquipment, "Medical Equipment");
    assert.notEqual(
      enMessages.hero.title,
      (frMessages as { hero: { title: string } }).hero.title,
    );
  });
});

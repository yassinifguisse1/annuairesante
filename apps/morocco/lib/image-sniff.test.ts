import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkProfileImage, listingInitials, sniffImage } from "./image-sniff.ts";
import { jpegHeader, pngHeader, webpLosslessHeader, webpLossyHeader, webpExtendedHeader } from "./image-fixtures.ts";

describe("sniffImage", () => {
  it("reads PNG dimensions", () => {
    assert.deepEqual(sniffImage(pngHeader(640, 480)), { contentType: "image/png", width: 640, height: 480 });
  });

  it("reads JPEG dimensions after APP segments", () => {
    assert.deepEqual(sniffImage(jpegHeader(800, 600)), { contentType: "image/jpeg", width: 800, height: 600 });
  });

  it("reads lossy, lossless and extended WebP dimensions", () => {
    assert.deepEqual(sniffImage(webpLossyHeader(320, 240)), { contentType: "image/webp", width: 320, height: 240 });
    assert.deepEqual(sniffImage(webpLosslessHeader(300, 200)), { contentType: "image/webp", width: 300, height: 200 });
    assert.deepEqual(sniffImage(webpExtendedHeader(1200, 900)), { contentType: "image/webp", width: 1200, height: 900 });
  });

  it("rejects SVG, GIF and text whatever the declared type", () => {
    const encode = (text: string) => new TextEncoder().encode(text);
    assert.equal(sniffImage(encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), null);
    assert.equal(sniffImage(encode("GIF89a\x01\x00\x01\x00")), null);
    assert.equal(sniffImage(encode("%PDF-1.4")), null);
    assert.equal(sniffImage(new Uint8Array()), null);
  });
});

describe("checkProfileImage", () => {
  it("accepts a normal photo", () => {
    const bytes = jpegHeader(1200, 1500);
    assert.deepEqual(checkProfileImage(bytes, 300_000), { ok: true, image: { contentType: "image/jpeg", width: 1200, height: 1500 } });
  });

  it("rejects files over 5 MB", () => {
    assert.deepEqual(checkProfileImage(pngHeader(500, 500), 5 * 1024 * 1024 + 1), { ok: false, reason: "too_large" });
  });

  it("rejects oversized and tiny pixel sizes", () => {
    assert.deepEqual(checkProfileImage(pngHeader(8000, 600), 1000), { ok: false, reason: "dimensions" });
    assert.deepEqual(checkProfileImage(pngHeader(6000, 6000), 1000), { ok: false, reason: "dimensions" });
    assert.deepEqual(checkProfileImage(pngHeader(32, 32), 1000), { ok: false, reason: "dimensions" });
  });

  it("rejects unsupported bytes", () => {
    assert.deepEqual(checkProfileImage(new TextEncoder().encode("<svg/>"), 6), { ok: false, reason: "unsupported_type" });
  });
});

describe("listingInitials", () => {
  for (const [name, initials] of [
    ["Dr Amina El Idrissi", "AE"],
    ["Pharmacie Atlas", "PA"],
    ["Clinique", "C"],
    ["د. أمينة الإدريسي", "دأ"],
    ["  ", "?"],
  ] as const) {
    it(`${name || "(blank)"} → ${initials}`, () => {
      assert.equal(listingInitials(name), initials);
    });
  }
});

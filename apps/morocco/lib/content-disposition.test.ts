import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { attachmentContentDisposition } from "./content-disposition.ts";

describe("attachmentContentDisposition", () => {
  it("keeps plain ASCII names", () => {
    assert.equal(attachmentContentDisposition("licence.pdf"), 'attachment; filename="licence.pdf"');
  });

  it("encodes Arabic and accented names into a valid header value", () => {
    for (const name of ["رخصة.pdf", "attestation-médecin.pdf", "scan 📄.png"]) {
      const value = attachmentContentDisposition(name);
      assert.doesNotThrow(() => new Headers({ "Content-Disposition": value }));
      assert.match(value, /filename\*=UTF-8''/);
      const encoded = value.split("filename*=UTF-8''")[1] ?? "";
      assert.equal(decodeURIComponent(encoded), name);
    }
    assert.match(attachmentContentDisposition("attestation-médecin.pdf"), /filename="attestation-medecin\.pdf"/);
    assert.match(attachmentContentDisposition("رخصة.pdf"), /filename="evidence\.pdf"/);
  });

  it("strips quotes, backslashes, and control characters", () => {
    const value = attachmentContentDisposition('bad"\r\nname\\.pdf');
    assert.equal(value, 'attachment; filename="badname.pdf"');
    assert.doesNotThrow(() => new Headers({ "Content-Disposition": value }));
  });

  it("falls back when nothing usable remains", () => {
    assert.equal(attachmentContentDisposition(' "" '), 'attachment; filename="evidence"');
  });
});

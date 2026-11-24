import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { LEAD_HONEYPOT_FIELD_NAME } from "./lead-honeypot.ts";

const here = dirname(fileURLToPath(import.meta.url));
const formSource = readFileSync(
  join(here, "../components/public-profile/lead-contact-form.tsx"),
  "utf8",
);
const submissionSource = readFileSync(
  join(here, "../convex/leads/submission.ts"),
  "utf8",
);

describe("Lead honeypot field contract", () => {
  it("uses a shared non-semantic field name that avoids autofill heuristics", () => {
    assert.equal(LEAD_HONEYPOT_FIELD_NAME, "hp_chk");
    assert.doesNotMatch(
      LEAD_HONEYPOT_FIELD_NAME,
      /^(website|url|homepage|email|phone|name)$/i,
    );
    assert.match(
      submissionSource,
      new RegExp(`LEAD_HONEYPOT_FIELD_NAME = "${LEAD_HONEYPOT_FIELD_NAME}"`),
    );
  });

  it("wires the form honeypot as empty, non-focusable, and a11y-hidden", () => {
    assert.match(formSource, /LEAD_HONEYPOT_FIELD_NAME/);
    assert.match(formSource, /name=\{LEAD_HONEYPOT_FIELD_NAME\}/);
    assert.match(formSource, /hpField:/);
    assert.doesNotMatch(formSource, /name=["']website["']/);
    assert.doesNotMatch(formSource, /data\.get\(["']website["']\)/);

    assert.match(formSource, /aria-hidden=["']true["']/);
    assert.match(formSource, /tabIndex=\{-1\}/);
    assert.match(formSource, /defaultValue=["']["']/);
    assert.match(formSource, /autoComplete=["']off["']/);
    assert.match(formSource, /data-lpignore=["']true["']/);
    assert.match(formSource, /data-1p-ignore=["']true["']/);
    assert.match(formSource, /pointer-events-none/);

    const honeypotBlock = formSource.match(
      /<div aria-hidden=["']true["'][\s\S]*?name=\{LEAD_HONEYPOT_FIELD_NAME\}[\s\S]*?<\/div>/,
    )?.[0];
    assert.ok(honeypotBlock, "expected honeypot markup block");
    assert.match(honeypotBlock, /autoComplete=["']off["']/);
    assert.doesNotMatch(
      honeypotBlock,
      /autoComplete=["'](?:name|email|tel|url)["']/,
    );

    // Name/email autofill belongs on the real contact fields only.
    assert.match(formSource, /name=["']contactName["']/);
    assert.match(formSource, /autoComplete=["']name["']/);
    assert.match(formSource, /name=["']contactEmail["']/);
    assert.match(formSource, /autoComplete=["']email["']/);
  });
});

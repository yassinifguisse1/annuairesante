import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_DIRECTORY_VIEW_MODE,
  parseDirectoryViewMode,
} from "./directory-view.ts";

describe("directory view preference", () => {
  it("defaults to list for missing or unknown values", () => {
    assert.equal(parseDirectoryViewMode(null), DEFAULT_DIRECTORY_VIEW_MODE);
    assert.equal(parseDirectoryViewMode(""), "list");
    assert.equal(parseDirectoryViewMode("cards"), "list");
  });

  it("accepts only list and grid", () => {
    assert.equal(parseDirectoryViewMode("list"), "list");
    assert.equal(parseDirectoryViewMode("grid"), "grid");
  });
});

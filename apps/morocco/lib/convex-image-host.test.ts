import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { convexImagePattern, isLoopbackImageUrl } from "./convex-image-host.ts";

describe("convexImagePattern", () => {
  it("allows only the deployment's storage path", () => {
    assert.deepEqual(convexImagePattern("https://happy-otter-123.convex.cloud"), {
      protocol: "https",
      hostname: "happy-otter-123.convex.cloud",
      port: "",
      pathname: "/api/storage/**",
      search: "",
    });
    assert.deepEqual(convexImagePattern("http://127.0.0.1:3210")?.port, "3210");
  });

  it("ignores missing or malformed URLs", () => {
    assert.equal(convexImagePattern(undefined), null);
    assert.equal(convexImagePattern("not a url"), null);
    assert.equal(convexImagePattern("ftp://example.com"), null);
  });
});

describe("isLoopbackImageUrl", () => {
  it("detects local deployments", () => {
    assert.equal(isLoopbackImageUrl("http://127.0.0.1:3210/api/storage/x"), true);
    assert.equal(isLoopbackImageUrl("http://localhost:3210/api/storage/x"), true);
    assert.equal(isLoopbackImageUrl("https://happy-otter-123.convex.cloud/api/storage/x"), false);
  });
});

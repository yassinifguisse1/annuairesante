import assert from "node:assert/strict";
import test from "node:test";

import { PROFILE_IMAGE_MAX_BYTES } from "./image-sniff.ts";
import { planImage } from "./prepare-image.ts";

const plan = (width: number, height: number, type = "image/jpeg", bytes = 300_000) =>
  planImage({ width, height, type, bytes });

test("leaves a picture the server accepts untouched", () => {
  assert.equal(plan(1200, 900), null);
  assert.equal(plan(2000, 2000, "image/webp"), null);
  assert.equal(plan(64, 64, "image/png"), null);
});

test("shrinks large camera photos and keeps their shape", () => {
  assert.deepEqual(plan(8160, 6120), { width: 2000, height: 1500, drawnWidth: 2000, drawnHeight: 1500 });
  assert.deepEqual(plan(3000, 12000), { width: 500, height: 2000, drawnWidth: 500, drawnHeight: 2000 });
});

test("puts tiny or very thin pictures on a white background", () => {
  assert.deepEqual(plan(32, 32), { width: 64, height: 64, drawnWidth: 32, drawnHeight: 32 });
  assert.deepEqual(plan(10000, 100), { width: 2000, height: 64, drawnWidth: 2000, drawnHeight: 20 });
});

test("converts heavy files and other formats without changing their size", () => {
  const same = { width: 800, height: 600, drawnWidth: 800, drawnHeight: 600 };
  assert.deepEqual(plan(800, 600, "image/png", PROFILE_IMAGE_MAX_BYTES + 1), same);
  assert.deepEqual(plan(800, 600, "image/avif"), same);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { tag } from "./panel.ts";

// A tag lays a chip of the panel's fill under its label, wide enough for every cell of it.
test("a tag sits on a chip of the fill", () => {
  const found = tag({ x: 16, y: 32, width: 320, height: 160 }, "unit", "#4bdfcb", "#101414");

  assert.match(found, /^<rect x="28" y="40" width="40" height="16" fill="#101414"\/>\n<text x="32" y="48" /);
});

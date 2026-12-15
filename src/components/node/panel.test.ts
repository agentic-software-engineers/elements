import assert from "node:assert/strict";
import { test } from "node:test";
import { tag } from "./panel.ts";

// A tag lays a chip of the panel's fill under its name and detail, wide enough for every cell of both.
test("a tag sits on a chip of the fill", () => {
  const found = tag({ x: 16, y: 32, width: 320, height: 160 }, "unit", "[Node: Linux]", "#4bdfcb", "#101414");

  assert.deepEqual(
    [found.split("\n")[0], [...found.matchAll(/<text x="(\d+)"[^>]*>([^<]+)</g)].map((match) => `${match[1] ?? ""} ${match[2] ?? ""}`)],
    ['<rect x="28" y="40" width="126" height="16" fill="#101414"/>', ["32 unit", "64 [Node: Linux]"]],
  );
});

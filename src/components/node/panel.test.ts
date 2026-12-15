import assert from "node:assert/strict";
import { test } from "node:test";
import { tag } from "./panel.ts";

// A tag lays a chip of the page under its icon, name and detail, wide enough for all three.
test("a tag sits on a chip of the page", () => {
  const found = tag(
    { x: 16, y: 32, width: 320, height: 160 },
    { icon: "laptop", name: "unit", detail: "[Node: Linux]", fill: "#f5fafa", radius: 3, ink: "#0d0f0f", muted: "#4a5262", accent: "#3b6fe0" },
  );

  assert.deepEqual(
    [found.split("\n")[0], [...found.matchAll(/<text x="([\d.]+)"[^>]*>([^<]+)</g)].map((match) => `${match[1] ?? ""} ${match[2] ?? ""}`)],
    ['<rect x="20" y="36" width="148" height="24" rx="3" fill="#f5fafa"/>', ["46 unit", "78.11 [Node: Linux]"]],
  );
});

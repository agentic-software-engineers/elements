import assert from "node:assert/strict";
import { test } from "node:test";
import { box, needs } from "./box.ts";

const card = { icon: "daemon", name: "gateway", detail: "[part: Go]", description: "takes every request" };
const outline = { fill: "#ffffff", stroke: "#cccccc", width: 1, dash: [], radius: 6 };
const ink = { ink: "#000000", muted: "#555555", accent: "#3b6fe0" };

// A box of three lines and more shows the name, the detail and the description.
test("a tall box shows its description", () => {
  const found = box({ x: 0, y: 0, width: 320, height: 64 }, card, outline, ink, 20);

  assert.deepEqual([...found.matchAll(/>([^<]+)<\/text>/g)].map((match) => match[1]), ["gateway", "[part: Go]", "takes every request"]);
});

// A narrow box wraps its card and needs the height of every line.
test("a narrow box wraps its whole card", () => {
  const found = box({ x: 0, y: 0, width: 132, height: 96 }, card, outline, ink, 20);

  assert.deepEqual(
    [[...found.matchAll(/>([^<]+)<\/text>/g)].map((match) => match[1]), needs(card, 132, 20)],
    [["gateway", "[part: Go]", "takes every", "request"], 72],
  );
});

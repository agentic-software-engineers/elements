import assert from "node:assert/strict";
import { test } from "node:test";
import { route } from "./route.ts";

const look = `fill="none" stroke="#333333" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;

// A route runs through its points and points its open arrowhead along its last step.
test("a route points its arrow along the last step", () => {
  const found = route(
    [
      { x: 0, y: 0 },
      { x: 0, y: 32 },
      { x: 64, y: 32 },
    ],
    { color: "#333333", width: 1.5, dash: [], leg: 6 },
  );

  assert.equal(found, `<path d="M0 0 L0 32 L64 32" ${look}/>\n<path d="M59.76 36.24 L64 32 L59.76 27.76" ${look}/>`);
});

// A dashed route of a plain end stops at its last point.
test("a dashed route ends plainly", () => {
  const found = route(
    [
      { x: 0, y: 0 },
      { x: 32, y: 0 },
    ],
    { color: "#333333", width: 1.5, dash: [4, 4] },
  );

  assert.equal(found, `<path d="M0 0 L32 0" ${look} stroke-dasharray="4 4"/>`);
});

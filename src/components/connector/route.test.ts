import assert from "node:assert/strict";
import { test } from "node:test";
import { route } from "./route.ts";

// A solid route runs through its points and points its arrow along its last step.
test("a route points its arrow along the last step", () => {
  const found = route(
    [
      { x: 0, y: 0 },
      { x: 0, y: 32 },
      { x: 64, y: 32 },
    ],
    { color: "#333333", dashed: false, arrow: true },
  );

  assert.equal(
    found,
    `<path d="M0 0 L0 32 L64 32" fill="none" stroke="#333333" stroke-width="1.5"/>\n<polygon points="64,32 56,36 56,28" fill="#333333"/>`,
  );
});

// A dashed route ends plainly at its last point.
test("a dashed route ends plainly", () => {
  const found = route(
    [
      { x: 0, y: 0 },
      { x: 32, y: 0 },
    ],
    { color: "#333333", dashed: true, arrow: false },
  );

  assert.equal(found, `<path d="M0 0 L32 0" fill="none" stroke="#333333" stroke-width="1.5" stroke-dasharray="6 4"/>`);
});

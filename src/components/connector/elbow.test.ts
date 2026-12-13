import assert from "node:assert/strict";
import { test } from "node:test";
import { elbow } from "./elbow.ts";

// An elbow leaves its start to the right, turns at the trunk, and ends at its target with a dot.
test("an elbow turns at its trunk", () => {
  const found = elbow({ x: 0, y: 16 }, { x: 96, y: 64 }, 32, "#333333");

  assert.equal(
    found,
    `<path d="M0 16 H32 V64 H96" fill="none" stroke="#333333" stroke-width="2"/>\n<circle cx="96" cy="64" r="3" fill="#333333"/>`,
  );
});

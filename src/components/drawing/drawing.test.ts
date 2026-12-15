import assert from "node:assert/strict";
import { test } from "node:test";
import { document, place } from "./drawing.ts";

// A drawing of one dot, two grid steps wide.
const dot = { width: 32, height: 16, body: `<circle cx="8" cy="8" r="2"/>` };

// A placed drawing moves and scales as one group.
test("a placed drawing moves and scales", () => {
  const found = place(dot, 48, 64, 0.5);

  assert.equal(found, `<g transform="translate(48 64) scale(0.5)">\n<circle cx="8" cy="8" r="2"/>\n</g>`);
});

// A document wraps a drawing in an SVG of its size.
test("a document takes the drawing's size", async () => {
  const found = await document(dot);

  assert.equal(
    found,
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="16" viewBox="0 0 32 16">\n<circle cx="8" cy="8" r="2"/>\n</svg>\n`,
  );
});

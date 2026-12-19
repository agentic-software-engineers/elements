import { expect, test } from "vitest";
import { stack } from "../../theme/families.ts";
import { document, place } from "./drawing.ts";
import { embedded } from "./embedded.ts";

// A drawing of one dot, two grid steps wide.
const dot = { width: 32, height: 16, body: `<circle cx="8" cy="8" r="2"/>` };

// A placed drawing moves as one group.
test("a placed drawing moves as one group", () => {
  const found = place(dot, 48, 64);

  expect(found).toBe(`<g transform="translate(48 64)">\n<circle cx="8" cy="8" r="2"/>\n</g>`);
});

// A document wraps a drawing in an SVG of its size.
test("a document takes the drawing's size", () => {
  const found = document(dot);

  expect(found).toBe(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="16" viewBox="0 0 32 16">\n<circle cx="8" cy="8" r="2"/>\n</svg>\n`);
});

// A document of text names its fonts and leaves their faces to the page that shows it.
test("a document of text leaves the font faces to the page", () => {
  const found = document({ width: 32, height: 16, body: `<text font-family="${stack("mono")}">a</text>` });

  expect(found).not.toContain("@font-face");
  expect(found).toContain("font-variant-ligatures:none");
});

// An embedded document carries the faces of the fonts its text uses.
test("an embedded document carries its font faces", async () => {
  const found = await embedded({ width: 32, height: 16, body: `<text font-family="${stack("mono")}">a</text>` });

  expect(found).toContain("@font-face{font-family:'Geist Mono'");
});

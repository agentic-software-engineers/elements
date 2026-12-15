import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { icon, pascal } from "./icon.ts";

const Dot = icon("dot-ring", [["circle", { cx: "8", cy: "8", r: "3" }]]);

// An icon draws at the grid's size in the current color, hidden from assistive technology.
test("an icon draws at its native size", () => {
  const found = renderToStaticMarkup(createElement(Dot));

  assert.equal(
    found,
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="ase-icon ase-icon-dot-ring" aria-hidden="true"><circle cx="8" cy="8" r="3"></circle></svg>`,
  );
});

// An icon takes a size, a color and a class, and an absolute stroke keeps its pixels at any size.
test("an icon takes its props", () => {
  const found = renderToStaticMarkup(createElement(Dot, { size: 32, color: "red", absoluteStrokeWidth: true, className: "size-8", "aria-label": "dot" }));

  assert.match(found, /width="32" height="32"/);
  assert.match(found, /stroke="red" stroke-width="0.75"/);
  assert.match(found, /class="ase-icon ase-icon-dot-ring size-8" aria-label="dot">/);
});

// Only an accessibility prop with a value describes an icon, and content alone leaves it decoration.
test("an accessibility prop with a value describes an icon", () => {
  const hidden = (props: Record<string, unknown>): boolean => renderToStaticMarkup(createElement(Dot, props)).includes('aria-hidden="true"');

  assert.deepEqual(
    [hidden({ role: "img" }), hidden({ title: "dot" }), hidden({ "aria-label": undefined }), hidden({ children: createElement("title", null, "dot") })],
    [false, false, true, true],
  );
});

// A component carries the name it is exported by.
test("an icon carries its PascalCase name", () => {
  assert.deepEqual([Dot.displayName, pascal("chevrons-up-down")], ["DotRing", "ChevronsUpDown"]);
});

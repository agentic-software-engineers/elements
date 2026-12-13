import assert from "node:assert/strict";
import { test } from "node:test";
import { palette, rgb } from "./palette.ts";
import { colors } from "./tokens.ts";

// One of the 16 named colors resolves to its ASE token.
test("a named color takes its ASE token", () => {
  const found = palette(6);

  assert.equal(found, colors.currentCyan);
});

// A color of the 256 palette resolves through the xterm color cube.
test("a cube color resolves through the cube", () => {
  const found = [palette(16), palette(110), palette(231)];

  assert.deepEqual(found, ["#000000", "#87afd7", "#ffffff"]);
});

// A gray of the 256 palette resolves along the gray ramp.
test("a gray resolves along the ramp", () => {
  const found = [palette(232), palette(255)];

  assert.deepEqual(found, ["#080808", "#eeeeee"]);
});

// A true color keeps its own value.
test("a true color keeps its value", () => {
  const found = rgb(0x0a0b0c);

  assert.equal(found, "#0a0b0c");
});

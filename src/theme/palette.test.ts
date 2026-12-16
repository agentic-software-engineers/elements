import { expect, test } from "vitest";
import { cube, rgb } from "./palette.ts";

// A color of the 256 palette resolves through the xterm color cube.
test("a cube color resolves through the cube", () => {
  const found = [cube(16), cube(110), cube(231)];

  expect(found).toStrictEqual(["#000000", "#87afd7", "#ffffff"]);
});

// A gray of the 256 palette resolves along the gray ramp.
test("a gray resolves along the ramp", () => {
  const found = [cube(232), cube(255)];

  expect(found).toStrictEqual(["#080808", "#eeeeee"]);
});

// A true color keeps its own value.
test("a true color keeps its value", () => {
  const found = rgb(0x0a0b0c);

  expect(found).toBe("#0a0b0c");
});

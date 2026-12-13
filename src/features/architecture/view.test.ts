import assert from "node:assert/strict";
import { test } from "node:test";
import { parse as model } from "./model.ts";
import { parse } from "./view.ts";

// A model of a box holding a part, a second part beside it, and one outside.
const built = model(`kinds:
  part: {color: caption}
elements:
  box: {kind: part, name: box}
  inner: {kind: part, name: inner, in: box}
  beside: {kind: part, name: beside, in: box}
  outside: {kind: part, name: outside}
relationships:
  - {from: inner, to: beside, line: traffic}
  - {from: inner, to: outside, line: traffic}
  - {from: box, to: inner, line: control}
`);

// View reads a view of the model with its places written after the title.
function view(places: string, rest = ""): ReturnType<typeof parse> {
  return parse(`title: test\nplace:\n${places}${rest}`, built, "views/test.yaml");
}

const box = "  box: {at: [0, 0], size: [20, 10]}\n";
const exclude = "exclude:\n  - {from: box, to: inner}\n";

// A spot turns into pixels inside its parent, and the parent draws as a panel.
test("places nest inside their parents", () => {
  const found = view(`${box}  inner: {at: [1, 2], size: [8, 3]}\n`, exclude);

  assert.deepEqual(
    found.placed.map(({ element, x, y, width, height, holds }) => [element.id, x, y, width, height, holds]),
    [
      ["box", 0, 0, 320, 160, true],
      ["inner", 16, 32, 128, 48, false],
    ],
  );
});

// Parts side by side join by a straight line through the middle of what they share.
test("facing parts join by a straight line", () => {
  const found = view(`${box}  inner: {at: [1, 2], size: [8, 3]}\n  beside: {at: [11, 2], size: [8, 3]}\n`, exclude);

  assert.deepEqual(found.routes.map((each) => each.points), [
    [
      { x: 144, y: 56 },
      { x: 176, y: 56 },
    ],
  ]);
});

// Parts apart on both axes join by a step through the middle of the gap.
test("parts apart join by a step", () => {
  const found = view(`${box}  inner: {at: [1, 2], size: [8, 3]}\n  outside: {at: [24, 12], size: [8, 3]}\n`, exclude);

  assert.deepEqual(found.routes.map((each) => each.points), [
    [
      { x: 80, y: 80 },
      { x: 80, y: 136 },
      { x: 448, y: 136 },
      { x: 448, y: 192 },
    ],
  ]);
});

// A route through points leaves and enters through the sides its first and last points face.
test("a route runs through its points", () => {
  const found = view(
    `${box}  inner: {at: [1, 2], size: [8, 3]}\n  outside: {at: [24, 12], size: [8, 3]}\n`,
    `${exclude}routes:\n  - {from: inner, to: outside, via: [[5, 13]]}\n`,
  );

  assert.deepEqual(found.routes.map((each) => each.points), [
    [
      { x: 80, y: 80 },
      { x: 80, y: 208 },
      { x: 384, y: 208 },
    ],
  ]);
});

// Each slip of a view names its file and where it sits.
test("a view names the place of each problem", () => {
  const inner = "  inner: {at: [1, 2], size: [8, 3]}\n";
  const cases: [string, string, RegExp][] = [
    ["  ghost: {at: [0, 0], size: [1, 1]}\n", "", /views\/test.yaml: place.ghost names no element of the model/],
    ["  outside: {at: [0, 0], size: [0, 1]}\n", "", /place.outside.size is not at least one cell each way/],
    ["  outside: {at: [0], size: [1, 1]}\n", "", /place.outside.at is not a pair of whole numbers/],
    ["  outside: {at: [-1, 0], size: [1, 1]}\n", "", /place.outside.at is left of or above the view/],
    [`${box}  inner: {at: [1, 1], size: [8, 3]}\n`, exclude, /place.inner does not fit inside box/],
    [`${box}  inner: {at: [12, 2], size: [8, 3]}\n`, exclude, /place.inner does not fit inside box/],
    [`${box}${inner}  beside: {at: [8, 3], size: [8, 3]}\n`, exclude, /place.beside overlaps place.inner/],
    [`${box}${inner}`, "", /place.box holds or sits in inner, exclude the relationship between them from the view/],
    [`${box}${inner}`, "exclude:\n  - {from: inner, to: box}\n", /exclude\[0\] names no relationship of the model from inner to box/],
    [`${box}${inner}`, `${exclude}routes:\n  - {from: inner, to: outside, via: [[1, 1]]}\n`, /routes\[0\] names no relationship this view draws/],
    [
      `${box}${inner}  outside: {at: [24, 12], size: [8, 3]}\n`,
      `${exclude}routes:\n  - {from: inner, to: outside, via: [[5, 13], [6, 14]]}\n`,
      /routes\[0\].via\[1\] does not line up with via\[0\]/,
    ],
    [
      `${box}${inner}  outside: {at: [24, 12], size: [8, 3]}\n`,
      `${exclude}routes:\n  - {from: inner, to: outside, via: [[30, 13]]}\n`,
      /routes\[0\].via\[0\] lines up with no side of inner/,
    ],
    [
      `${box}${inner}  outside: {at: [24, 12], size: [8, 3]}\n`,
      `${exclude}routes:\n  - {from: inner, to: outside, via: [[5, 20]]}\n`,
      /routes\[0\].via\[0\] lines up with no side of outside/,
    ],
  ];

  // Each case fails with its own message.
  for (const [places, rest, problem] of cases) {
    assert.throws(() => view(places, rest), problem, places + rest);
  }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { layout, type Box, type Placed } from "./layout.ts";

// A box of a size, joined at its middle, with the children given.
function box(width: number, height: number, children: Box[] = []): Box {
  return { width, height, anchor: height / 2, children };
}

// A tree of a wide root, two children of different heights, and a grandchild.
const tree = box(336, 240, [box(336, 240, [box(200, 32)]), box(160, 32), box(160, 32)]);

// Every placed box of a layout, the root first.
function all(placed: Placed<Box>): Placed<Box>[] {
  return [placed, ...placed.children.flatMap(all)];
}

// Each depth takes a column as wide as its widest box, after a gap.
test("each depth takes a column", () => {
  const { root } = layout(tree);

  const found = [...new Set(all(root).map((placed) => placed.x))];

  assert.deepEqual(found, [32, 464, 896]);
});

// Every box lands on the 16 px grid.
test("every box lands on the grid", () => {
  const { root, width, height } = layout(tree);

  const off = all(root).filter((placed) => placed.x % 16 !== 0 || placed.y % 16 !== 0);

  assert.deepEqual([off, width % 16, height % 16], [[], 0, 0]);
});

// Boxes in one column keep a gap between them.
test("boxes in a column keep apart", () => {
  const { root } = layout(tree);

  const column = root.children.map((placed) => [placed.y, placed.y + placed.box.height]);
  const gaps = column.slice(1).map(([top], index) => (top ?? 0) - (column[index]?.[1] ?? 0));

  assert.ok(gaps.every((gap) => gap >= 16), `gaps ${gaps.join(", ")}`);
});

// The layout's size holds every box with a margin.
test("the layout holds every box", () => {
  const { root, width, height } = layout(tree);

  const outside = all(root).filter((placed) => placed.x + placed.box.width + 32 > width || placed.y + placed.box.height + 32 > height || placed.y < 32);

  assert.deepEqual(outside, []);
});

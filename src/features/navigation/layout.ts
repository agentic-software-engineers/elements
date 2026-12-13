import { hierarchy, tree, type HierarchyPointNode } from "d3-hierarchy";

// A box is a node of a tree to place: its size, the height its connectors meet it at, and its children.
export interface Box {
  readonly width: number;
  readonly height: number;
  readonly anchor: number;
  readonly children: readonly Box[];
}

// A placed box is a box with the top left corner it takes in the drawing.
export interface Placed<B extends Box> {
  readonly box: B;
  readonly x: number;
  readonly y: number;
  readonly children: readonly Placed<B>[];
}

// The grid every position snaps to, the margin around the tree, and the gaps between columns and between boxes.
const grid = 16;
const margin = 32;
const columnGap = 96;
const rowGap = 32;

// Snap rounds a length to the grid, up where it has to hold something.
function snap(length: number, up = false): number {
  return (up ? Math.ceil(length / grid) : Math.round(length / grid)) * grid;
}

// Layout places a tree from left to right: a column for each depth as wide as its widest box, and within a column
// the tidy tree of d3-hierarchy (Buchheim's Reingold–Tilford), each box apart from the next by half their heights
// and a gap, every corner on the grid.
export function layout<B extends Box & { readonly children: readonly B[] }>(
  root: B,
): { root: Placed<B>; width: number; height: number } {
  const nodes = tree<B>()
    .nodeSize([grid, 1])
    .separation((a, b) => Math.ceil((a.data.height + b.data.height) / 2 / grid + rowGap / grid))(
    hierarchy(root, (box) => box.children),
  );

  const widths: number[] = [];
  // Each depth is as wide as its widest box.
  for (const node of nodes.descendants()) {
    widths[node.depth] = Math.max(widths[node.depth] ?? 0, node.data.width);
  }
  const columns: number[] = [];
  let left = margin;
  // Each column starts after the one before it and the gap.
  for (const width of widths) {
    columns.push(left);
    left += width + columnGap;
  }
  const top = (node: HierarchyPointNode<B>): number => snap(node.x - node.data.height / 2);
  const shift = margin - Math.min(...nodes.descendants().map(top));

  // Place turns a node of the tidy tree into a placed box, its children after it.
  const place = (node: HierarchyPointNode<B>): Placed<B> => ({
    box: node.data,
    x: columns[node.depth] ?? margin,
    y: top(node) + shift,
    children: (node.children ?? []).map(place),
  });
  const placed = place(nodes);
  const boxes = nodes.descendants().map((node) => ({ right: (columns[node.depth] ?? margin) + node.data.width, bottom: top(node) + shift + node.data.height }));
  return {
    root: placed,
    width: snap(Math.max(...boxes.map((box) => box.right)) + margin, true),
    height: snap(Math.max(...boxes.map((box) => box.bottom)) + margin, true),
  };
}

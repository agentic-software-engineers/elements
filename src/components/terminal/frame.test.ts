import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { document } from "../drawing/drawing.ts";
import { frame } from "./frame.ts";
import { read } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// The frame draws every style as the reference SVG shows it.
test("the frame draws every style", async (t) => {
  const screen = await read(await styles());

  const svg = await document(frame(screen));

  t.assert.fileSnapshot(svg, fileURLToPath(new URL("testdata/styles.svg", import.meta.url)), {
    serializers: [(value: string) => value],
  });
});

// The frame measures its cells and padding in whole steps of the 16 px grid.
test("the frame snaps to the grid", async () => {
  const screen = await read(await styles());

  const drawing = frame(screen);

  assert.deepEqual([drawing.width, drawing.height], [192, 80]);
});

// Text that reads as markup is escaped.
test("the frame escapes markup", async () => {
  const screen = await read("<a & b>");

  const drawing = frame(screen);

  assert.match(drawing.body, />&lt;a &amp; b&gt;</);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { document } from "../drawing/drawing.ts";
import { modes } from "../../theme/style.ts";
import { frame } from "./frame.ts";
import { read } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// The frame draws every style in each mode as the reference SVGs show it.
test("the frame draws every style", async (t) => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  // Each mode draws the screen as its reference shows it.
  for (const mode of modes) {
    t.assert.fileSnapshot(await document(frame(screen, mode)), fileURLToPath(new URL(`testdata/styles.${mode}.svg`, import.meta.url)), {
      serializers: [(value: string) => value],
    });
  }
});

// The frame measures its cells, padding and bar in whole steps of the 16 px grid.
test("the frame snaps to the grid", async () => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  const drawing = frame(screen, "dark");

  assert.deepEqual([drawing.width, drawing.height], [192, 96]);
});

// Text that reads as markup is escaped.
test("the frame escapes markup", async () => {
  const screen = await read("<a & b>", { cols: 8, rows: 1 });

  const drawing = frame(screen, "dark");

  assert.match(drawing.body, />&lt;a &amp; b&gt;</);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { frame } from "./frame.ts";
import { read } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// The frame draws every style as the reference SVG shows it.
test("the frame draws every style", async (t) => {
  const screen = await read(await styles());

  const svg = frame(screen);

  t.assert.fileSnapshot(svg, fileURLToPath(new URL("testdata/styles.svg", import.meta.url)), {
    serializers: [(value: string) => value],
  });
});

// The frame measures its cells and padding in whole steps of the 16 px grid.
test("the frame snaps to the grid", async () => {
  const screen = await read(await styles());

  const svg = frame(screen);

  assert.match(svg, /^<svg [^>]*width="192" height="80" viewBox="0 0 192 80"/);
});

// Text that reads as markup is escaped.
test("the frame escapes markup", async () => {
  const screen = await read("<a & b>");

  const svg = frame(screen);

  assert.match(svg, />&lt;a &amp; b&gt;</);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { palette } from "../../theme/palette.ts";
import { colors } from "../../theme/tokens.ts";
import { read } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// A screen takes its size from its lines and from the cells they wrote.
test("a screen measures its lines and cells", async () => {
  const ansi = await styles();

  const screen = await read(ansi);

  assert.deepEqual([screen.cols, screen.rows], [20, 3]);
});

// Bold and dim text keep the default colors.
test("bold and dim text keep the default colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi);

  assert.deepEqual(
    [screen.cells[0]?.[0], screen.cells[0]?.[6]],
    [
      { text: "a", width: 1, fg: colors.foam, bg: colors.harborNight, bold: true, dim: false },
      { text: "b", width: 1, fg: colors.foam, bg: colors.harborNight, bold: false, dim: true },
    ],
  );
});

// Colored text takes its foreground and background from the palette.
test("colored text takes the palette colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi);

  assert.deepEqual(
    [screen.cells[1]?.[1], screen.cells[1]?.[8]],
    [
      { text: "t", width: 1, fg: colors.harborNight, bg: colors.currentCyan, bold: true, dim: false },
      { text: "╭", width: 1, fg: palette(8), bg: colors.harborNight, bold: false, dim: false },
    ],
  );
});

// Inverse text swaps the default colors.
test("inverse text swaps the colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi);

  assert.deepEqual(screen.cells[2]?.[0], {
    text: "i",
    width: 1,
    fg: colors.harborNight,
    bg: colors.foam,
    bold: false,
    dim: false,
  });
});

// A wide glyph fills two cells, and the second holds no text of its own.
test("a wide glyph fills two cells", async () => {
  const ansi = await styles();

  const screen = await read(ansi);

  assert.deepEqual(
    screen.cells[2]?.slice(12, 14).map((cell) => [cell.text, cell.width]),
    [
      ["界", 2],
      ["", 0],
    ],
  );
});

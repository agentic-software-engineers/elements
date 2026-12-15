import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { read, size } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// A screen fills the standard terminal unless it names a size of its own.
test("a screen takes the size of its terminal", async () => {
  const ansi = await styles();

  const found = await Promise.all([read(ansi), read(ansi, { cols: 20, rows: 3 })]);

  assert.deepEqual(
    found.map((screen) => [screen.cols, screen.rows, screen.cells.length, screen.cells[0]?.length]),
    [
      [80, 24, 24, 80],
      [20, 3, 3, 20],
    ],
  );
});

// A line longer than the terminal goes on in the next row.
test("a long line wraps at the last column", async () => {
  const screen = await read("abcdefghij", { cols: 4, rows: 3 });

  assert.deepEqual(
    screen.cells.map((row) => row.map((cell) => cell.text || " ").join("")),
    ["abcd", "efgh", "ij  "],
  );
});

// Lines past the last row push the first ones out of view.
test("a screen keeps the last rows in view", async () => {
  const screen = await read("one\ntwo\nsix", { cols: 3, rows: 2 });

  assert.deepEqual(
    screen.cells.map((row) => row.map((cell) => cell.text).join("")),
    ["two", "six"],
  );
});

// A size reads from COLSxROWS and names that form where it reads as no terminal.
test("a size reads as columns and rows", () => {
  assert.deepEqual(size("100x30"), { cols: 100, rows: 30 });
  for (const text of ["100", "0x30", "ax30", "100x30x2", "1.5x30"]) {
    assert.throws(() => size(text), { message: `size "${text}", want COLSxROWS` });
  }
});

// Bold and dim text keep the default colors.
test("bold and dim text keep the default colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  assert.deepEqual(
    [screen.cells[0]?.[0], screen.cells[0]?.[6]],
    [
      { text: "a", width: 1, fg: "foreground", bg: "background", bold: true, dim: false },
      { text: "b", width: 1, fg: "foreground", bg: "background", bold: false, dim: true },
    ],
  );
});

// Colored text takes its foreground and background from the palette.
test("colored text takes the palette colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  assert.deepEqual(
    [screen.cells[1]?.[1], screen.cells[1]?.[8]],
    [
      { text: "t", width: 1, fg: "ansi 0", bg: "ansi 6", bold: true, dim: false },
      { text: "╭", width: 1, fg: "ansi 8", bg: "background", bold: false, dim: false },
    ],
  );
});

// Inverse text swaps the default colors.
test("inverse text swaps the colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  assert.deepEqual(screen.cells[2]?.[0], {
    text: "i",
    width: 1,
    fg: "background",
    bg: "foreground",
    bold: false,
    dim: false,
  });
});

// A wide glyph fills two cells, and the second holds no text of its own.
test("a wide glyph fills two cells", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  assert.deepEqual(
    screen.cells[2]?.slice(12, 14).map((cell) => [cell.text, cell.width]),
    [
      ["界", 2],
      ["", 0],
    ],
  );
});

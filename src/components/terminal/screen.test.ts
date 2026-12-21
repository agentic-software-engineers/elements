import { readFile } from "node:fs/promises";
import { expect, onTestFinished, test } from "vitest";
import xterm from "@xterm/headless";
import { read, screen, size, trim } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// A screen fills the standard terminal unless it names a size of its own.
test("a screen takes the size of its terminal", async () => {
  const ansi = await styles();

  const found = await Promise.all([read(ansi), read(ansi, { cols: 20, rows: 3 })]);

  expect(found.map((screen) => [screen.cols, screen.rows, screen.cells.length, screen.cells[0]?.length])).toStrictEqual([
    [80, 24, 24, 80],
    [20, 3, 3, 20],
  ]);
});

// A line longer than the terminal goes on in the next row.
test("a long line wraps at the last column", async () => {
  const screen = await read("abcdefghij", { cols: 4, rows: 3 });

  expect(screen.cells.map((row) => row.map((cell) => cell.text || " ").join(""))).toStrictEqual(["abcd", "efgh", "ij  "]);
});

// Lines past the last row push the first ones out of view.
test("a screen keeps the last rows in view", async () => {
  const screen = await read("one\ntwo\nsix", { cols: 3, rows: 2 });

  expect(screen.cells.map((row) => row.map((cell) => cell.text).join(""))).toStrictEqual(["two", "six"]);
});

// A size reads from COLSxROWS and names that form where it reads as no terminal.
test("a size reads as columns and rows", () => {
  expect(size("100x30")).toStrictEqual({ cols: 100, rows: 30 });
  // Each other form names the form a size takes.
  for (const text of ["100", "0x30", "ax30", "100x30x2", "1.5x30"]) {
    expect(() => size(text)).toThrow(expect.objectContaining({ message: `size "${text}", want COLSxROWS` }));
  }
});

// Bold and dim text keep the default colors.
test("bold and dim text keep the default colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  expect([screen.cells[0]?.[0], screen.cells[0]?.[6]]).toStrictEqual([
    { text: "a", width: 1, fg: "foreground", bg: "background", bold: true, dim: false },
    { text: "b", width: 1, fg: "foreground", bg: "background", bold: false, dim: true },
  ]);
});

// Colored text takes its foreground and background from the palette.
test("colored text takes the palette colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  expect([screen.cells[1]?.[1], screen.cells[1]?.[8]]).toStrictEqual([
    { text: "t", width: 1, fg: "ansi 0", bg: "ansi 6", bold: true, dim: false },
    { text: "╭", width: 1, fg: "ansi 8", bg: "background", bold: false, dim: false },
  ]);
});

// Inverse text swaps the default colors.
test("inverse text swaps the colors", async () => {
  const ansi = await styles();

  const screen = await read(ansi, { cols: 20, rows: 3 });

  expect(screen.cells[2]?.[0]).toStrictEqual({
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

  expect(screen.cells[2]?.slice(12, 14).map((cell) => [cell.text, cell.width])).toStrictEqual([
    ["界", 2],
    ["", 0],
  ]);
});

// A terminal's own buffer reads as the same screen its text reads as.
test("a live buffer reads as the screen of its text", async () => {
  const ansi = await styles();
  const live = new xterm.Terminal({ allowProposedApi: true, cols: 20, convertEol: true, rows: 3, scrollback: 0 });
  onTestFinished(() => {
    live.dispose();
  });
  await new Promise<void>((done) => {
    live.write(ansi, done);
  });

  const found = screen(live.buffer.active, { cols: 20, rows: 3 });

  expect(found).toStrictEqual(await read(ansi, { cols: 20, rows: 3 }));
});

// A trimmed screen ends at its last row that shows anything, ink or a background of its own.
test("a trimmed screen ends at its last used row", async () => {
  const found = await Promise.all([read("one\n\nthree\n", { cols: 5, rows: 6 }), read("\u001b[41m \u001b[0m", { cols: 5, rows: 4 }), read("", { cols: 5, rows: 4 })]);

  expect(found.map((each) => trim(each).rows)).toStrictEqual([3, 1, 1]);
  expect(trim(found[0]).cells.length).toBe(3);
});

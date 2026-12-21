import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { embedded } from "../drawing/embedded.ts";
import { fixture } from "../../testing/fixture.ts";
import { modes } from "../../theme/style.ts";
import { frame } from "./frame.ts";
import { read } from "./screen.ts";

// Styles is the fixture screen, three lines of twenty cells in every style a screen uses.
async function styles(): Promise<string> {
  return readFile(new URL("testdata/styles.ansi", import.meta.url), "utf8");
}

// The frame draws every style in each mode as the reference SVGs show it.
test("the frame draws every style", async () => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  // Each mode draws the screen as its reference shows it.
  for (const mode of modes) {
    await expect(await embedded(frame(screen, mode))).toMatchFileSnapshot(fileURLToPath(new URL(`testdata/styles.${mode}.svg`, import.meta.url)));
  }
});

// The window measures its bar, the padding of one grid step around the cells, and the cells.
test("the window measures its bar, padding and cells", async () => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  const drawing = frame(screen, "dark");

  expect([drawing.width, drawing.height]).toStrictEqual([192, 108]);
});

// Text that reads as markup is escaped.
test("the frame escapes markup", async () => {
  const screen = await read("<a & b>", { cols: 8, rows: 1 });

  const drawing = frame(screen, "dark");

  expect(drawing.body).toMatch(/>&lt;a &amp; b&gt;</);
});

// The window draws its cells below the bar and inside the padding, and says where.
test("the window places its grid below the bar", async () => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  const found = frame(screen, "dark");

  expect(found.grid).toStrictEqual({ cols: 20, rows: 3, cell: { width: 8, height: 16 }, origin: { x: 16, y: 44 } });
});

// The bare frame is the grid of cells alone, from the top left corner.
test("the bare frame is the grid alone", async () => {
  const screen = await read(await styles(), { cols: 20, rows: 3 });

  const found = frame(screen, "dark", "bare");

  expect([found.width, found.height]).toStrictEqual([160, 48]);
  expect(found.grid).toStrictEqual({ cols: 20, rows: 3, cell: { width: 8, height: 16 }, origin: { x: 0, y: 0 } });
  expect(found.body).not.toContain("<circle");
});

// The theme's colors name the page's variables, and a color of the screen's own stays as it is.
test("the theme draws in the page's variables", async () => {
  const screen = await read("\u001b[31mred\u001b[0m \u001b[38;2;1;2;3mown\u001b[0m", { cols: 8, rows: 1 });

  const found = frame(screen, "theme").body;

  expect(found).toContain(`fill="var(--ase-terminal-1)"`);
  expect(found).toContain(`fill="var(--ase-window-body-fill)"`);
  expect(found).toContain(`stroke="var(--ase-window-border)"`);
  expect(found).toContain(`fill="var(--ase-window-lights-close)"`);
  expect(found).toContain(`fill="#010203"`);
});

// A title names the window in the middle of its bar.
test("the window names its title in the bar", async () => {
  const screen = await read("a", { cols: 20, rows: 1 });

  const found = frame(screen, "dark", "window", fixture.markup).body;

  expect(found).toMatch(/<text x="96" y="14" text-anchor="middle"[^>]*>example &lt;test&gt;<\/text>/);
});

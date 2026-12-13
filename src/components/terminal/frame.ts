import { colors, font } from "../../theme/tokens.ts";
import type { Cell, Screen } from "./screen.ts";

// One cell measures half a grid step across and a full step down, and the padding is one step,
// so a frame lands on the 16 px grid at any size.
const cell = { width: 8, height: 16 } as const;
const padding = 16;
// The font size whose monospace advance of 0.6 em fills one cell.
const size = 13.33;

// A run is a stretch of cells in one row that draw alike.
interface Run {
  readonly col: number;
  readonly cols: number;
  readonly cells: readonly Cell[];
}

// Runs splits a row into stretches whose cells share the key, wide glyphs counted by their cells.
function runs(row: readonly Cell[], key: (cell: Cell) => string): Run[] {
  const found: { col: number; cols: number; key: string; cells: Cell[] }[] = [];
  let col = 0;
  // Each glyph joins the stretch before it when it draws alike, or starts a new one.
  for (const glyph of row) {
    // The second half of a wide glyph belongs to the glyph before it.
    if (glyph.width === 0) {
      continue;
    }
    const last = found.at(-1);
    // A glyph that draws like the stretch before it extends that stretch.
    if (last?.key === key(glyph)) {
      last.cols += glyph.width;
      last.cells.push(glyph);
    } else {
      found.push({ col, cols: glyph.width, key: key(glyph), cells: [glyph] });
    }
    col += glyph.width;
  }
  return found;
}

// Escape writes text so markup characters read as text.
function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Backgrounds draws each stretch of a row that sets its own background.
function backgrounds(row: readonly Cell[], y: number): string[] {
  return runs(row, (glyph) => glyph.bg)
    .filter((run) => run.cells[0]?.bg !== colors.harborNight)
    .map((run) => {
      const x = padding + run.col * cell.width;
      const width = run.cols * cell.width;
      return `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(cell.height)}" fill="${run.cells[0]?.bg ?? colors.harborNight}"/>`;
    });
}

// Inked says whether a glyph puts ink on the cell, which a space leaves out.
function inked(glyph: Cell): boolean {
  return glyph.text.trim() !== "";
}

// Span counts the cells a list of glyphs covers.
function span(glyphs: readonly Cell[]): number {
  return glyphs.reduce((sum, glyph) => sum + glyph.width, 0);
}

// Texts draws each stretch of a row in one style, from its first to its last glyph,
// stretched to its cells so it stays on the grid in any monospace font.
function texts(row: readonly Cell[], y: number): string[] {
  return runs(row, (glyph) => `${glyph.fg} ${String(glyph.bold)} ${String(glyph.dim)}`).flatMap((run) => {
    const start = run.cells.findIndex(inked);
    const end = run.cells.findLastIndex(inked);
    const drawn = run.cells.slice(start, end + 1);
    const first = drawn[0];
    // A stretch of spaces leaves the background as it is.
    if (first === undefined) {
      return [];
    }
    const x = padding + (run.col + span(run.cells.slice(0, start))) * cell.width;
    const text = drawn.map((glyph) => glyph.text || " ").join("");
    const bold = first.bold ? ` font-weight="700"` : "";
    const dim = first.dim ? ` fill-opacity="0.5"` : "";
    return [
      `<text x="${String(x)}" y="${String(y + cell.height / 2)}" textLength="${String(span(drawn) * cell.width)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${first.fg}"${bold}${dim}>${escape(text)}</text>`,
    ];
  });
}

// Frame draws a screen as an SVG, a dark rounded panel with the screen's cells on the grid.
export function frame(screen: Screen): string {
  const width = screen.cols * cell.width + 2 * padding;
  const height = screen.rows * cell.height + 2 * padding;
  const rows = screen.cells.map((row, index) => ({ row, y: padding + index * cell.height }));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}" font-family='${font}' font-size="${String(size)}">`,
    `<rect width="${String(width)}" height="${String(height)}" rx="8" fill="${colors.harborNight}"/>`,
    ...rows.flatMap(({ row, y }) => backgrounds(row, y)),
    ...rows.flatMap(({ row, y }) => texts(row, y)),
    `</svg>`,
    "",
  ].join("\n");
}

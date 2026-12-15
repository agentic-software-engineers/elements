import { stack } from "../../theme/fonts.ts";
import { measures, palette, terminal, type Mode, type Terminal } from "../../theme/style.ts";
import { escape, type Drawing } from "../drawing/drawing.ts";
import type { Cell, Color, Screen } from "./screen.ts";

// One cell measures half a grid step across and a full step down, the padding is one step, and the window's bar of
// three dots takes one more step above the screen, so a frame lands on the 16 px grid at any size.
const cell = { width: 8, height: 16 } as const;
const padding = 16;
const bar = 16;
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

// Resolve gives the color a cell's color draws in for a terminal's colors.
function resolve(color: Color, colors: Terminal): string {
  // The defaults and the named colors take the mode's colors, and a color of its own stays as it is.
  if (color === "foreground") {
    return colors.foreground;
  }
  if (color === "background") {
    return colors.background;
  }
  return color.startsWith("ansi ") ? (colors.named[Number(color.slice(5))] ?? colors.foreground) : color;
}

// Backgrounds draws each stretch of a row that sets its own background.
function backgrounds(row: readonly Cell[], y: number, colors: Terminal): string[] {
  return runs(row, (glyph) => glyph.bg)
    .filter((run) => run.cells[0]?.bg !== "background")
    .map((run) => {
      const x = padding + run.col * cell.width;
      const width = run.cols * cell.width;
      return `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(cell.height)}" fill="${resolve(run.cells[0]?.bg ?? "background", colors)}"/>`;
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
function texts(row: readonly Cell[], y: number, colors: Terminal): string[] {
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
      `<text x="${String(x)}" y="${String(y + cell.height / 2)}" textLength="${String(span(drawn) * cell.width)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${resolve(first.fg, colors)}"${bold}${dim}>${escape(text)}</text>`,
    ];
  });
}

// Frame draws a screen in a mode as a window: a rounded surface with a hairline edge, a bar of three dots, and the
// screen's cells on the grid below it.
export function frame(screen: Screen, mode: Mode): Drawing {
  const colors = terminal(mode);
  const { line } = palette(mode);
  const width = screen.cols * cell.width + 2 * padding;
  const height = bar + screen.rows * cell.height + 2 * padding;
  const rows = screen.cells.map((row, index) => ({ row, y: bar + padding + index * cell.height }));
  const inset = measures.hairline / 2;
  const dots = [0, 1, 2].map((index) => `<circle cx="${String(padding + index * 10)}" cy="${String(padding)}" r="3" fill="${line}"/>`);
  const body = [
    `<g font-family="${stack("mono")}" font-size="${String(size)}">`,
    `<rect x="${String(inset)}" y="${String(inset)}" width="${String(width - 2 * inset)}" height="${String(height - 2 * inset)}" rx="${String(measures.radius)}" fill="${colors.background}" stroke="${line}" stroke-width="${String(measures.hairline)}"/>`,
    ...dots,
    ...rows.flatMap(({ row, y }) => backgrounds(row, y, colors)),
    ...rows.flatMap(({ row, y }) => texts(row, y, colors)),
    `</g>`,
  ].join("\n");
  return { width, height, body };
}

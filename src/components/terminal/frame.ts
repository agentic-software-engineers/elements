import { stack } from "../../theme/families.ts";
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

// Backgrounds draws each stretch of a row that sets its own background, the row starting at a left edge.
function backgrounds(row: readonly Cell[], left: number, y: number, colors: Terminal): string[] {
  return runs(row, (glyph) => glyph.bg)
    .filter((run) => run.cells[0]?.bg !== "background")
    .map((run) => {
      const x = left + run.col * cell.width;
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
// stretched to its cells so it stays on the grid in any monospace font, the row starting at a left edge.
function texts(row: readonly Cell[], left: number, y: number, colors: Terminal): string[] {
  return runs(row, (glyph) => `${glyph.fg} ${String(glyph.bold)} ${String(glyph.dim)}`).flatMap((run) => {
    const start = run.cells.findIndex(inked);
    const end = run.cells.findLastIndex(inked);
    const drawn = run.cells.slice(start, end + 1);
    const first = drawn[0];
    // A stretch of spaces leaves the background as it is.
    if (first === undefined) {
      return [];
    }
    const x = left + (run.col + span(run.cells.slice(0, start))) * cell.width;
    const text = drawn.map((glyph) => glyph.text || " ").join("");
    const bold = first.bold ? ` font-weight="700"` : "";
    const dim = first.dim ? ` fill-opacity="0.5"` : "";
    return [
      `<text x="${String(x)}" y="${String(y + cell.height / 2)}" textLength="${String(span(drawn) * cell.width)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${resolve(first.fg, colors)}"${bold}${dim}>${escape(text)}</text>`,
    ];
  });
}

// Colors are the colors a frame draws in: those of a mode, written out, or the theme's, as the --ase-terminal-
// variables of the page that shows the frame, so one drawing follows the page between light and dark. The theme's
// colors reach an SVG that sits inline in the page, and an SVG shown as an image, as a README shows one, takes a mode.
export type Colors = Mode | "theme";

// A variant is how much of a terminal a frame draws: the window around the screen, or the bare grid of cells.
export type Variant = "window" | "bare";

// A grid is where a frame draws its cells: their count across and down, the size of one cell, and the top left
// corner of the first one, in the frame's own units. A box over columns c0 to c1 and rows r0 to r1 then starts at
// origin + c0 × cell.width across and origin + r0 × cell.height down.
export interface Grid {
  readonly cols: number;
  readonly rows: number;
  readonly cell: { readonly width: number; readonly height: number };
  readonly origin: { readonly x: number; readonly y: number };
}

// A frame is the drawing of a screen together with the grid its cells sit on.
export interface Frame extends Drawing {
  readonly grid: Grid;
}

// Paint is the colors of a screen and the line of its window's edge.
interface Paint extends Terminal {
  readonly line: string;
}

// Paints gives the colors a frame draws in, written out for a mode or named as the theme's variables.
function paints(colors: Colors): Paint {
  // The theme names each color by its variable, which the page sets for its mode.
  if (colors === "theme") {
    return {
      foreground: "var(--ase-terminal-foreground)",
      background: "var(--ase-terminal-background)",
      named: Array.from({ length: 16 }, (_, index) => `var(--ase-terminal-${String(index)})`),
      line: "var(--ase-line)",
    };
  }
  return { ...terminal(colors), line: palette(colors).line };
}

// Frame draws a screen in its colors. The window variant draws a rounded surface with a hairline edge, a bar of three
// dots, and the cells on the grid below it. The bare variant draws the cells alone on their background.
export function frame(screen: Screen, colors: Colors, variant: Variant = "window"): Frame {
  const paint = paints(colors);
  const windowed = variant === "window";
  const origin = windowed ? { x: padding, y: bar + padding } : { x: 0, y: 0 };
  const width = screen.cols * cell.width + 2 * origin.x;
  const height = screen.rows * cell.height + (windowed ? bar + 2 * padding : 0);
  const rows = screen.cells.map((row, index) => ({ row, y: origin.y + index * cell.height }));
  const inset = measures.hairline / 2;
  const surface = windowed
    ? [
        `<rect x="${String(inset)}" y="${String(inset)}" width="${String(width - 2 * inset)}" height="${String(height - 2 * inset)}" rx="${String(measures.radius)}" fill="${paint.background}" stroke="${paint.line}" stroke-width="${String(measures.hairline)}"/>`,
        ...[0, 1, 2].map((index) => `<circle cx="${String(padding + index * 10)}" cy="${String(padding)}" r="3" fill="${paint.line}"/>`),
      ]
    : [`<rect width="${String(width)}" height="${String(height)}" fill="${paint.background}"/>`];
  const body = [
    `<g font-family="${stack("mono")}" font-size="${String(size)}">`,
    ...surface,
    ...rows.flatMap(({ row, y }) => backgrounds(row, origin.x, y, paint)),
    ...rows.flatMap(({ row, y }) => texts(row, origin.x, y, paint)),
    `</g>`,
  ].join("\n");
  return { width, height, body, grid: { cols: screen.cols, rows: screen.rows, cell, origin } };
}

import { stack } from "../../theme/families.ts";
import { measures, terminal, windowStyle, type Mode, type Terminal, type Window } from "../../theme/style.ts";
import { escape, type Drawing } from "../drawing/drawing.ts";
import type { Cell, Color, Screen } from "./screen.ts";

// One cell measures the style's grid unit across and its grid cell down, and the padding around the cells is one grid
// cell. The cells keep that grid among themselves, and the window's bar above them takes its own height.
const cell = { width: measures.grid.unit, height: measures.grid.cell } as const;
const padding = measures.grid.cell;
// The font size whose monospace advance of 0.6 em fills one cell, to two decimals.
const size = Math.round((cell.width / 0.6) * 100) / 100;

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

// Paint is the colors of a screen and the window it shows in.
interface Paint extends Terminal {
  readonly window: Window;
}

// Variable names a theme variable of the page.
function variable(name: string): string {
  return `var(--ase-${name})`;
}

// Paints gives the colors a frame draws in, written out for a mode or named as the theme's variables.
function paints(colors: Colors): Paint {
  // A mode writes its colors out.
  if (colors !== "theme") {
    return { ...terminal(colors), window: windowStyle(colors) };
  }
  // The theme names each color by its variable, which the page sets for its mode, and keeps the measures, which every
  // mode shares.
  const measures = windowStyle("light");
  const light = (name: string): string => variable(`window-lights-${name}`);
  return {
    foreground: variable("terminal-foreground"),
    background: variable("terminal-background"),
    named: Array.from({ length: 16 }, (_, index) => variable(`terminal-${String(index)}`)),
    window: {
      ...measures,
      bar: { ...measures.bar, fill: variable("window-bar-fill"), rule: variable("window-bar-rule") },
      lights: {
        ...measures.lights,
        colors: { close: light("close"), minimize: light("minimize"), zoom: light("zoom"), closeRing: light("close-ring"), minimizeRing: light("minimize-ring"), zoomRing: light("zoom-ring") },
      },
      title: { ...measures.title, color: variable("window-title-color") },
      border: variable("window-border"),
      body: variable("window-body-fill"),
    },
  };
}

// Number writes a measure for an attribute.
function n(value: number): string {
  return String(value);
}

// Chrome draws a window of a size around its body: the body, the bar with its rounded top, the rule below the bar,
// the three lights, the title in the middle of the bar, and the border over all of it.
function chrome(width: number, height: number, style: Window, title: string): string[] {
  const inset = style.stroke / 2;
  const right = width - inset;
  const radius = style.radius - inset;
  const bar = style.bar.height;
  const top = `M${n(inset)} ${n(bar)}V${n(inset + radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(inset + radius)} ${n(inset)}H${n(right - radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(right)} ${n(inset + radius)}V${n(bar)}Z`;
  const { size, gap, colors } = style.lights;
  const lights = [
    [colors.close, colors.closeRing],
    [colors.minimize, colors.minimizeRing],
    [colors.zoom, colors.zoomRing],
  ].map(
    ([fill = "", ring = ""], index) =>
      `<circle cx="${n(style.bar.padding + size / 2 + index * (size + gap))}" cy="${n(bar / 2)}" r="${n((size - style.stroke) / 2)}" fill="${fill}" stroke="${ring}" stroke-width="${n(style.stroke)}"/>`,
  );
  const name =
    title === ""
      ? []
      : [
          `<text x="${n(width / 2)}" y="${n(bar / 2)}" text-anchor="middle" dominant-baseline="central" font-family="${stack(style.title.family)}" font-size="${n(style.title.size)}" font-weight="${n(style.title.weight)}" fill="${style.title.color}">${escape(title)}</text>`,
        ];
  return [
    `<rect x="${n(inset)}" y="${n(inset)}" width="${n(width - 2 * inset)}" height="${n(height - 2 * inset)}" rx="${n(radius)}" fill="${style.body}"/>`,
    `<path d="${top}" fill="${style.bar.fill}"/>`,
    `<path d="M${n(inset)} ${n(bar - inset)}H${n(right)}" stroke="${style.bar.rule}" stroke-width="${n(style.stroke)}"/>`,
    ...lights,
    ...name,
    `<rect x="${n(inset)}" y="${n(inset)}" width="${n(width - 2 * inset)}" height="${n(height - 2 * inset)}" rx="${n(radius)}" fill="none" stroke="${style.border}" stroke-width="${n(style.stroke)}"/>`,
  ];
}

// Frame draws a screen in its colors. The window variant draws the screen in the style's window, with a title in its
// bar where one is given. The bare variant draws the cells alone on their background.
export function frame(screen: Screen, colors: Colors, variant: Variant = "window", title = ""): Frame {
  const paint = paints(colors);
  const windowed = variant === "window";
  const bar = paint.window.bar.height;
  const origin = windowed ? { x: padding, y: bar + padding } : { x: 0, y: 0 };
  const width = screen.cols * cell.width + 2 * origin.x;
  const height = screen.rows * cell.height + (windowed ? bar + 2 * padding : 0);
  const rows = screen.cells.map((row, index) => ({ row, y: origin.y + index * cell.height }));
  const surface = windowed ? chrome(width, height, paint.window, title) : [`<rect width="${n(width)}" height="${n(height)}" fill="${paint.background}"/>`];
  const body = [
    `<g font-family="${stack("mono")}" font-size="${String(size)}">`,
    ...surface,
    ...rows.flatMap(({ row, y }) => backgrounds(row, origin.x, y, paint)),
    ...rows.flatMap(({ row, y }) => texts(row, origin.x, y, paint)),
    `</g>`,
  ].join("\n");
  return { width, height, body, grid: { cols: screen.cols, rows: screen.rows, cell, origin } };
}

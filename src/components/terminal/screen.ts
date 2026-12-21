import xterm, { type IBuffer, type IBufferCell } from "@xterm/headless";
import { cube, rgb } from "../../theme/palette.ts";

// A color of a cell: the terminal's default text or page, one of its 16 named colors by index, or a color of its own,
// which a mode resolves when the screen draws.
export type Color = "foreground" | "background" | `ansi ${string}` | `#${string}`;

// A cell is one place of the terminal grid, with its colors read and inverse applied.
export interface Cell {
  readonly text: string;
  readonly width: number;
  readonly fg: Color;
  readonly bg: Color;
  readonly bold: boolean;
  readonly dim: boolean;
}

// A screen is the grid a terminal showed, row by row.
export interface Screen {
  readonly cols: number;
  readonly rows: number;
  readonly cells: readonly (readonly Cell[])[];
}

// A size is a terminal's columns and rows.
export interface Size {
  readonly cols: number;
  readonly rows: number;
}

// The standard terminal opens at 80 columns and 24 rows, as xterm and the VT100 do.
export const standard: Size = { cols: 80, rows: 24 };

// Size reads a size written as COLSxROWS.
export function size(text: string): Size {
  const [cols, rows, ...rest] = text.split("x").map(Number);
  // A size reads as one whole count of columns and one of rows, each at least one.
  if (cols === undefined || rows === undefined || rest.length > 0 || !Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) {
    throw new Error(`size "${text}", want COLSxROWS`);
  }
  return { cols, rows };
}

// Indexed reads an index of the 256-color palette: a named color by its index, and any other through the cube.
function indexed(index: number): Color {
  return index < 16 ? `ansi ${String(index)}` : (cube(index) as Color);
}

// Foreground reads a cell's text color, with the terminal's text color as the default.
function foreground(cell: IBufferCell): Color {
  // A palette index carries its own value.
  if (cell.isFgPalette()) {
    return indexed(cell.getFgColor());
  }
  // A true color carries its own value.
  if (cell.isFgRGB()) {
    return rgb(cell.getFgColor()) as Color;
  }
  return "foreground";
}

// Background reads a cell's background, with the terminal's page as the default.
function background(cell: IBufferCell): Color {
  // A palette index carries its own value.
  if (cell.isBgPalette()) {
    return indexed(cell.getBgColor());
  }
  // A true color carries its own value.
  if (cell.isBgRGB()) {
    return rgb(cell.getBgColor()) as Color;
  }
  return "background";
}

// Resolve turns one emulator cell into a plain cell.
function resolve(cell: IBufferCell): Cell {
  const fg = foreground(cell);
  const bg = background(cell);
  const inverse = cell.isInverse() !== 0;
  return {
    text: cell.getChars(),
    width: cell.getWidth(),
    fg: inverse ? bg : fg,
    bg: inverse ? fg : bg,
    bold: cell.isBold() !== 0,
    dim: cell.isDim() !== 0,
  };
}

// Screen reads the grid a terminal of a size keeps in view from its active buffer, the headless emulator's or a live
// terminal's on a page alike.
export function screen(buffer: IBuffer, { cols, rows }: Size): Screen {
  const grid: Cell[][] = [];
  // Each row of the view reads cell by cell.
  for (let y = 0; y < rows; y++) {
    const line = buffer.getLine(buffer.viewportY + y);
    const row: Cell[] = [];
    // The emulator holds a cell for every column of a line.
    for (let x = 0; x < cols; x++) {
      const cell = line?.getCell(x);
      // A cell the line holds joins the row.
      if (cell !== undefined) {
        row.push(resolve(cell));
      }
    }
    grid.push(row);
  }
  return { cols, rows, cells: grid };
}

// Read runs a screen kept as text with ANSI escape codes through a terminal emulator of a size, and returns the grid
// it shows. Long lines wrap at the last column, and the rows hold what a terminal of that height keeps in view.
export async function read(ansi: string, { cols, rows }: Size = standard): Promise<Screen> {
  // The headless emulator marks its buffer as proposed API, which the pinned version and the tests hold.
  const terminal = new xterm.Terminal({ allowProposedApi: true, cols, convertEol: true, rows, scrollback: 0 });
  await new Promise<void>((done) => {
    terminal.write(ansi, done);
  });
  const found = screen(terminal.buffer.active, { cols, rows });
  terminal.dispose();
  return found;
}

// Used says whether a cell shows anything: ink of its own or a background of its own.
function used(cell: Cell): boolean {
  return cell.text.trim() !== "" || cell.bg !== "background";
}

// Trim cuts the rows below the last one that shows anything, keeping at least one row, so a screen takes only the
// room its content needs.
export function trim(screen: Screen): Screen {
  const last = screen.cells.findLastIndex((row) => row.some(used));
  const rows = Math.max(last + 1, 1);
  return { cols: screen.cols, rows, cells: screen.cells.slice(0, rows) };
}

import xterm, { type IBufferCell } from "@xterm/headless";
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

// The emulator gets room for lines far wider than any terminal, so each line keeps its width.
const room = 1000;

// Indexed reads an index of the 256-color palette: a named color by its index, and any other through the cube.
function indexed(index: number): Color {
  return index < 16 ? `ansi ${String(index)}` : (cube(index) as Color);
}

// Foreground reads a cell's text color, with the terminal's text color as the default.
function foreground(cell: IBufferCell): Color {
  // A palette index and a true color each carry their own value.
  if (cell.isFgPalette()) {
    return indexed(cell.getFgColor());
  }
  if (cell.isFgRGB()) {
    return rgb(cell.getFgColor()) as Color;
  }
  return "foreground";
}

// Background reads a cell's background, with the terminal's page as the default.
function background(cell: IBufferCell): Color {
  // A palette index and a true color each carry their own value.
  if (cell.isBgPalette()) {
    return indexed(cell.getBgColor());
  }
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

// Read runs a screen kept as text with ANSI escape codes through a terminal emulator,
// and returns the grid it shows.
export async function read(ansi: string): Promise<Screen> {
  const rows = ansi.split("\n").length;
  // The headless emulator marks its buffer as proposed API, which the pinned version and the tests hold.
  const terminal = new xterm.Terminal({
    allowProposedApi: true,
    cols: room,
    convertEol: true,
    rows,
    scrollback: 0,
  });
  await new Promise<void>((done) => {
    terminal.write(ansi, done);
  });

  const buffer = terminal.buffer.active;
  const grid: Cell[][] = [];
  let cols = 0;
  // Each row reads cell by cell, and the furthest cell the text wrote sets the width.
  for (let y = 0; y < rows; y++) {
    const line = buffer.getLine(y);
    const row: Cell[] = [];
    // A cell nothing wrote has no text, while a written space has one.
    for (let x = 0; x < room; x++) {
      const cell = line?.getCell(x);
      // The emulator returns a cell for every place of a line it holds.
      if (cell === undefined) {
        break;
      }
      row.push(resolve(cell));
      if (cell.getChars() !== "") {
        cols = Math.max(cols, x + cell.getWidth());
      }
    }
    grid.push(row);
  }
  terminal.dispose();

  return { cols, rows, cells: grid.map((row) => row.slice(0, cols)) };
}

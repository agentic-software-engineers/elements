import { escape } from "../drawing/drawing.ts";
import { font } from "../../theme/tokens.ts";

// A type is a size of the monospace font and the width of one of its cells.
export interface Type {
  readonly glyph: number;
  readonly size: number;
}

// Body sets running text, a cell of the terminal frames.
export const body: Type = { glyph: 8, size: 13.33 };

// Heading sets the title of a drawing, half again as large.
export const heading: Type = { glyph: 12, size: 20 };

// The look of a line of text.
export interface Style {
  readonly bold?: boolean;
  readonly type?: Type;
}

// Text writes one line in the monospace font from its left end, held to its cells so it measures the same in any
// font.
export function text(x: number, y: number, words: string, fill: string, style: Style = {}): string {
  const { glyph, size } = style.type ?? body;
  const weight = style.bold === true ? ` font-weight="700"` : "";
  return `<text x="${String(x)}" y="${String(y)}" font-family='${font}' font-size="${String(size)}" textLength="${String(words.length * glyph)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${fill}"${weight}>${escape(words)}</text>`;
}

// Centered writes one line of text around a middle point.
export function centered(x: number, y: number, words: string, fill: string, style: Style = {}): string {
  const { glyph } = style.type ?? body;
  return text(x - (words.length * glyph) / 2, y, words, fill, style);
}

// Fit shortens a line to the cells of a width, an ellipsis closing a line it cuts.
export function fit(words: string, width: number, type: Type = body): string {
  const cells = Math.floor(width / type.glyph);
  return words.length <= cells ? words : `${words.slice(0, Math.max(cells - 1, 0))}…`;
}

// Wrap breaks words into at most a count of lines of a width, an ellipsis closing the last line where text is left.
export function wrap(words: string, width: number, count: number, type: Type = body): string[] {
  const cells = Math.floor(width / type.glyph);
  const lines: string[] = [];
  let line = "";
  // Each word joins the line while it fits and starts the next one otherwise.
  for (const word of words.split(/\s+/).filter((each) => each !== "")) {
    const joined = line === "" ? word : `${line} ${word}`;
    // A word that fits stays on the line.
    if (joined.length <= cells || line === "") {
      line = joined;
      continue;
    }
    lines.push(line);
    line = word;
  }
  // The last line counts once it holds a word.
  if (line !== "") {
    lines.push(line);
  }
  const kept = lines.slice(0, count).map((each) => fit(each, width, type));
  const last = kept.at(-1);
  // Text left over after the last line shows as an ellipsis on it.
  if (lines.length > count && last !== undefined && !last.endsWith("…")) {
    kept[kept.length - 1] = last.length < cells ? `${last}…` : `${last.slice(0, cells - 1)}…`;
  }
  return kept;
}

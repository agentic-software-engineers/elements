import { escape } from "../drawing/drawing.ts";
import { stack, types, type Type } from "../../theme/families.ts";
import { measure } from "../../theme/fonts.ts";

export type { Type } from "../../theme/families.ts";

// The types of the style: running text, the quieter caption for types and technologies, the name of an element, and
// the title of a drawing.
export const { body, caption, name, title } = types;

export { measure } from "../../theme/fonts.ts";

// Text writes one line from its left end, held to the width the font measures so it keeps its room in any font.
export function text(x: number, y: number, words: string, fill: string, type: Type = body): string {
  const width = measure(words, type);
  return `<text x="${String(x)}" y="${String(y)}" font-family="${stack(type.family)}" font-size="${String(type.size)}" font-weight="${String(type.weight)}" textLength="${String(round(width))}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${fill}">${escape(words)}</text>`;
}

// Centered writes one line of text around a middle point.
export function centered(x: number, y: number, words: string, fill: string, type: Type = body): string {
  return text(round(x - measure(words, type) / 2), y, words, fill, type);
}

// Round keeps a measure to two decimals, so drawings stay short and stable.
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

// Fit shortens a line to a width, an ellipsis closing a line it cuts.
export function fit(words: string, width: number, type: Type = body): string {
  // A line that fits stays whole.
  if (measure(words, type) <= width) {
    return words;
  }
  let kept = words;
  // Each step drops one character until the line and its ellipsis fit.
  while (kept !== "" && measure(`${kept}…`, type) > width) {
    kept = kept.slice(0, -1);
  }
  return `${kept.trimEnd()}…`;
}

// Wrap breaks words into at most a count of lines of a width, an ellipsis closing the last line where text is left.
export function wrap(words: string, width: number, count: number, type: Type = body): string[] {
  const lines: string[] = [];
  let line = "";
  // Each word joins the line while it fits and starts the next one otherwise.
  for (const word of words.split(/\s+/).filter((each) => each !== "")) {
    const joined = line === "" ? word : `${line} ${word}`;
    // A word that fits stays on the line.
    if (measure(joined, type) <= width || line === "") {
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
    kept[kept.length - 1] = fit(`${last} …`, width, type).replace(/ …$/, "…");
  }
  return kept;
}

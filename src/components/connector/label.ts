import type { Bounds } from "../node/panel.ts";
import { body, caption, centered } from "../text/text.ts";
import { neutral } from "../../theme/neutral.ts";

// Label writes what a line does at its bounds, each line of text centered, its technology last in a quieter gray,
// on a chip of the fill beneath so the line passes under it.
export function label(bounds: Bounds, lines: readonly string[], technology: string | undefined, fill: string): string {
  const { x, y, width, height } = bounds;
  const words = [
    ...lines.map((each) => ({ each, color: neutral.text, type: body })),
    ...(technology === undefined ? [] : [{ each: technology, color: neutral.caption, type: caption }]),
  ];
  return [
    `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="4" fill="${fill}"/>`,
    ...words.map((word, index) => centered(x + width / 2, y + 8 + index * 16, word.each, word.color, word.type)),
  ].join("\n");
}

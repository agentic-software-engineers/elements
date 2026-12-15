import type { Bounds } from "../node/panel.ts";
import { body, caption, centered } from "../text/text.ts";

// Label writes what a line does at its bounds, each line of text centered in the ink, the lines of its technology
// last in the muted color, on a chip of the fill beneath so the line passes under it.
export function label(bounds: Bounds, lines: readonly string[], technology: readonly string[], fill: string, ink: string, muted: string): string {
  const { x, y, width, height } = bounds;
  const words = [
    ...lines.map((each) => ({ each, color: ink, type: body })),
    ...technology.map((each) => ({ each, color: muted, type: caption })),
  ];
  return [
    `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="4" fill="${fill}"/>`,
    ...words.map((word, index) => centered(x + width / 2, y + 8 + index * 16, word.each, word.color, word.type)),
  ].join("\n");
}

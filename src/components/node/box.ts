import { body, caption, centered, fit, name, wrap, type Type } from "../text/text.ts";
import { neutral } from "../../theme/neutral.ts";
import { colors } from "../../theme/tokens.ts";
import type { Bounds } from "./panel.ts";

// What a box says, as C4 writes an element: its name, its kind and technology, and what it does.
export interface Card {
  readonly name: string;
  readonly detail: string;
  readonly description?: string;
}

// Lines of a box run 16 pixels apart, with half a line of room above and below them.
const line = 16;
const inset = 8;

// Box draws a node that holds none, its outline in its color and its card centered in it. A box of three lines or
// more shows the description, one of two lines its kind as well, and one line only its name.
export function box(bounds: Bounds, card: Card, color: string): string {
  const { x, y, width, height } = bounds;
  const room = width - 2 * inset;
  const count = Math.max(Math.floor((height - inset) / line), 1);
  const words = [
    { words: fit(card.name, room, name), fill: colors.foam, type: name },
    { words: fit(card.detail, room, caption), fill: neutral.caption, type: caption },
    ...wrap(card.description ?? "", room, Math.max(count - 2, 0)).map((each): { words: string; fill: string; type: Type } => ({ words: each, fill: neutral.text, type: body })),
  ].slice(0, count);
  const top = y + (height - words.length * line) / 2 + line / 2;
  return [
    `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="6" fill="${neutral.panel}" stroke="${color}"/>`,
    ...words.map((each, index) => centered(x + width / 2, top + index * line, each.words, each.fill, each.type)),
  ].join("\n");
}

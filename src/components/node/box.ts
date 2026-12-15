import { body, caption, fit, name, text, wrap } from "../text/text.ts";
import { glyph } from "./icon.ts";
import { shape, type Bounds, type Outline } from "./panel.ts";

// What a box says, as C4 writes an element: its icon, its name, its type and technology, and what it does.
export interface Card {
  readonly icon: string;
  readonly name: string;
  readonly detail: string;
  readonly description: string;
}

// The colors a box writes in: its name, its quieter detail and description, and its icon.
export interface Ink {
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
}

// Lines of a box run 16 pixels apart below half a line of room, beside an icon of a size with 12 pixels before it
// and 8 after.
const line = 16;
const room = 8;
const before = 12;
const after = 8;

// Box draws a node that holds none: its outline, its icon at the left, and its card beside it. A box of three lines
// or more shows the description, one of two lines its type as well, and one line only its name.
export function box(bounds: Bounds, card: Card, outline: Outline, ink: Ink, size: number): string {
  const { x, y, width, height } = bounds;
  const left = x + before + size + after;
  const across = x + width - before - left;
  const count = Math.max(Math.floor((height - room) / line), 1);
  const words = [
    { words: fit(card.name, across, name), fill: ink.ink, type: name },
    { words: fit(card.detail, across, caption), fill: ink.muted, type: caption },
    ...wrap(card.description, across, Math.max(count - 2, 0), body).map((each) => ({ words: each, fill: ink.muted, type: body })),
  ].slice(0, count);
  const top = y + (height - words.length * line) / 2 + line / 2;
  const first = Math.min(words.length, 2);
  return [
    shape(bounds, outline),
    glyph(card.icon, x + before, top - line / 2 + (first * line - size) / 2, size, ink.accent),
    ...words.map((each, index) => text(left, top + index * line, each.words, each.fill, each.type)),
  ].join("\n");
}

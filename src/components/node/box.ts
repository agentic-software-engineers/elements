import { body, caption, name, text, wrap, type Type } from "../text/text.ts";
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
// and 8 after, and 12 pixels of room at the right.
const line = 16;
const room = 8;
const before = 12;
const after = 8;

// A line of a box: its words, its type, and whether it writes in the ink or the muted color.
interface Row {
  readonly words: string;
  readonly type: Type;
  readonly strong: boolean;
}

// Rows wraps a card to the room beside its icon: the name, then the type and technology, then the description, each
// over as many lines as it takes.
function rows(card: Card, width: number, size: number): Row[] {
  const across = width - before - size - after - before;
  const all = Number.POSITIVE_INFINITY;
  return [
    ...wrap(card.name, across, all, name).map((words) => ({ words, type: name, strong: true })),
    ...wrap(card.detail, across, all, caption).map((words) => ({ words, type: caption, strong: false })),
    ...wrap(card.description, across, all, body).map((words) => ({ words, type: body, strong: false })),
  ];
}

// Needs gives the height a box of a width takes to show its whole card.
export function needs(card: Card, width: number, size: number): number {
  return rows(card, width, size).length * line + room;
}

// Box draws a node that holds none: its outline, its icon at the left beside the name, and its whole card beside it.
export function box(bounds: Bounds, card: Card, outline: Outline, ink: Ink, size: number): string {
  const { x, y, width, height } = bounds;
  const words = rows(card, width, size);
  const left = x + before + size + after;
  const top = y + (height - words.length * line) / 2 + line / 2;
  return [
    shape(bounds, outline),
    glyph(card.icon, x + before, top - line / 2 + (2 * line - size) / 2, size, ink.accent),
    ...words.map((each, index) => text(left, top + index * line, each.words, each.strong ? ink.ink : ink.muted, each.type)),
  ].join("\n");
}

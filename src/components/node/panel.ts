import { body, caption, measure, text } from "../text/text.ts";
import { glyph } from "./icon.ts";

// Where and how large a node of a diagram stands, in pixels.
export interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// An outline is how the shape of a node draws: its fill, its stroke in a color, width and dash, and its corners.
export interface Outline {
  readonly fill: string;
  readonly stroke: string;
  readonly width: number;
  readonly dash: readonly number[];
  readonly radius: number;
}

// Shape draws the rounded rectangle of a node in its outline.
export function shape(bounds: Bounds, outline: Outline): string {
  const { x, y, width, height } = bounds;
  const dash = outline.dash.length === 0 ? "" : ` stroke-dasharray="${outline.dash.join(" ")}"`;
  return `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="${String(outline.radius)}" fill="${outline.fill}" stroke="${outline.stroke}" stroke-width="${String(outline.width)}"${dash}/>`;
}

// A chip is the label of a node that holds others: its icon, its name and its detail, in their colors on a fill.
export interface Chip {
  readonly icon: string;
  readonly name: string;
  readonly detail: string;
  readonly fill: string;
  readonly radius: number;
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
}

// The chip's icon stands 16 pixels tall, one unit in from the node's corner.
const size = 16;
const inset = 8;

// Tag writes the label of a panel at its top left on a chip of the page, so lines that cross the panel pass under it.
export function tag(bounds: Bounds, chip: Chip): string {
  const { x, y } = bounds;
  const strong = { ...body, weight: 600 };
  const left = x + inset + size + 6;
  const named = measure(chip.name, strong);
  const width = Math.ceil(size + 6 + named + 8 + measure(chip.detail, caption)) + 8;
  const middle = y + inset + size / 2;
  return [
    `<rect x="${String(x + inset - 4)}" y="${String(y + inset - 4)}" width="${String(width)}" height="${String(size + 8)}" rx="${String(chip.radius)}" fill="${chip.fill}"/>`,
    glyph(chip.icon, x + inset, y + inset, size, chip.accent),
    text(left, middle, chip.name, chip.ink, strong),
    text(Math.round((left + named + 8) * 100) / 100, middle, chip.detail, chip.muted, caption),
  ].join("\n");
}

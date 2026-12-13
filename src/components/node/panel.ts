import { text } from "../text/text.ts";

// Where and how large a node of a diagram stands, in pixels.
export interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// Panel draws a node that holds others, an outline in its color around a fill a shade toward it, so nested panels
// read as layers.
export function panel(bounds: Bounds, color: string, fill: string): string {
  const { x, y, width, height } = bounds;
  return `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="8" fill="${fill}" stroke="${color}" stroke-width="1.5"/>`;
}

// Tag writes the label of a panel at its top left on a chip of the panel's fill, so lines that cross the panel pass
// under it.
export function tag(bounds: Bounds, label: string, color: string, fill: string): string {
  const { x, y } = bounds;
  return [
    `<rect x="${String(x + 12)}" y="${String(y + 8)}" width="${String(label.length * 8 + 8)}" height="16" fill="${fill}"/>`,
    text(x + 16, y + 16, label, color, { bold: true }),
  ].join("\n");
}

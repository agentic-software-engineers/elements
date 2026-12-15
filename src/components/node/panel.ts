import { text } from "../text/text.ts";
import { neutral } from "../../theme/neutral.ts";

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

// Tag writes the label of a panel at its top left, its name in the panel's color and a detail after it, on a chip of
// the panel's fill, so lines that cross the panel pass under it.
export function tag(bounds: Bounds, label: string, detail: string, color: string, fill: string): string {
  const { x, y } = bounds;
  const cells = detail === "" ? label.length : label.length + 1 + detail.length;
  return [
    `<rect x="${String(x + 12)}" y="${String(y + 8)}" width="${String(cells * 8 + 8)}" height="16" fill="${fill}"/>`,
    text(x + 16, y + 16, label, color, { bold: true }),
    ...(detail === "" ? [] : [text(x + 16 + (label.length + 1) * 8, y + 16, detail, neutral.caption)]),
  ].join("\n");
}

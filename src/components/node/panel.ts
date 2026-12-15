import { body, caption, measure, text } from "../text/text.ts";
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
  const strong = { ...body, weight: 600 };
  const named = measure(label, strong);
  const width = detail === "" ? named : named + 8 + measure(detail, caption);
  return [
    `<rect x="${String(x + 12)}" y="${String(y + 8)}" width="${String(Math.ceil(width) + 8)}" height="16" fill="${fill}"/>`,
    text(x + 16, y + 16, label, color, strong),
    ...(detail === "" ? [] : [text(Math.round(x + 16 + named + 8), y + 16, detail, neutral.caption, caption)]),
  ].join("\n");
}

import { rgb } from "./palette.ts";
import { colors } from "./tokens.ts";

// Channels reads a CSS hex color as its red, green and blue.
function channels(hex: string): readonly [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

// Mix blends Harbor Night toward Foam by a share from 0 to 1, so every gray comes from the brand.
export function mix(share: number): string {
  const [r0, g0, b0] = channels(colors.harborNight);
  const [r1, g1, b1] = channels(colors.foam);
  const blend = (from: number, to: number): number => Math.round(from + (to - from) * share);
  return rgb((blend(r0, r1) << 16) | (blend(g0, g1) << 8) | blend(b0, b1));
}

// The grays the drawings build on, each a share of the way from Harbor Night to Foam.
export const neutral = {
  // A page behind the drawings, a step darker than the panels.
  page: mix(0),
  // A panel that stands off the page.
  panel: mix(0.04),
  // The outline of a panel and the dots of the grid.
  border: mix(0.12),
  // A connector between panels.
  line: mix(0.2),
  // A caption under a panel.
  caption: mix(0.55),
} as const;

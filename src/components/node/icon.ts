import { icon } from "../../theme/style.ts";

// Glyph draws an icon of the set at a spot and size in a color, its strokes as the set draws them.
export function glyph(name: string, x: number, y: number, size: number, color: string): string {
  const scale = size / 16;
  return `<g transform="translate(${String(x)} ${String(y)}) scale(${String(scale)})" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icon(name)}</g>`;
}

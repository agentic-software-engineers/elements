import { readFileSync } from "node:fs";
import { iconSet } from "../../theme/style.ts";

// The artwork folder holds the copied icons, three levels up from this module both in the sources and in the built
// package.
const artwork = new URL("../../../artwork/", import.meta.url);

// Shapes reads the shapes of an icon of the set, drawn on a 16 pixel grid in the current color.
function shapes(name: string): string {
  const svg = readFileSync(new URL(`${iconSet}/${name}.svg`, artwork), "utf8");
  return svg
    .replace(/^<svg[^>]*>\s*/, "")
    .replace(/\s*<\/svg>\s*$/, "")
    .replaceAll(/\n\s*/g, "");
}

// Glyph draws an icon of the set at a spot and size in a color, its strokes as the set draws them.
export function glyph(name: string, x: number, y: number, size: number, color: string): string {
  const scale = size / 16;
  return `<g transform="translate(${String(x)} ${String(y)}) scale(${String(scale)})" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shapes(name)}</g>`;
}

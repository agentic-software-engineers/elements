// The terminal entry draws terminal screens as SVG in Node and in a browser alike: read a screen from ANSI text or
// from a live terminal's buffer, draw it as a window or as its bare grid, and write it as an SVG file whose text names
// the style's fonts for the page to load.
export { document, type Drawing } from "../components/drawing/drawing.ts";
export { frame, type Colors, type Frame, type Grid, type Variant } from "../components/terminal/frame.ts";
export { read, screen, size, standard, trim, type Cell, type Color, type Screen, type Size } from "../components/terminal/screen.ts";
export type { Mode } from "../theme/style.ts";

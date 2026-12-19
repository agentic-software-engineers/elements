import { stack, type Family } from "../../theme/families.ts";

// A drawing is a piece of SVG with its own size, drawn from its top left corner, which a larger drawing places.
export interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly body: string;
}

// Place puts a drawing at a spot of a larger one.
export function place(drawing: Drawing, x: number, y: number): string {
  return `<g transform="translate(${String(x)} ${String(y)})">\n${drawing.body}\n</g>`;
}

// Families lists the font families a drawing's text names.
export function families(drawing: Drawing): Family[] {
  return (["sans", "mono"] as const).filter((family) => drawing.body.includes(stack(family)));
}

// Words gives the characters a drawing's text shows, its markup read back to text.
export function words(drawing: Drawing): string {
  return drawing.body
    .replaceAll(/<[^>]*>/g, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

// Document writes a drawing as an SVG file of its size. Its text names the style's fonts, which the faces given carry
// along in the file, and which a page that loads the fonts itself leaves out.
export function document(drawing: Drawing, faces = ""): string {
  const { width, height, body } = drawing;
  // Text keeps every character as it is, so code and terminal output show their own characters.
  const plain = "text{font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0}";
  const style = families(drawing).length === 0 ? "" : `<style>${faces}${plain}</style>\n`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">\n${style}${body}\n</svg>\n`;
}

// Escape writes text so markup characters read as text.
export function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Background lays the page of a drawing with its dot grid, one dot every 16 pixels, under an id of the drawing's
// name so drawings on one page keep their patterns apart.
export function background(width: number, height: number, name: string, page: string, dot: string): string {
  const dots = `elements-dots-${name}`;
  return [
    `<defs><pattern id="${dots}" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${dot}"/></pattern></defs>`,
    `<rect width="${String(width)}" height="${String(height)}" fill="${page}"/>`,
    `<rect width="${String(width)}" height="${String(height)}" fill="url(#${dots})"/>`,
  ].join("\n");
}

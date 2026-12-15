import { embed, stack } from "../../theme/fonts.ts";

// A drawing is a piece of SVG with its own size, drawn from its top left corner, which a larger drawing places.
export interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly body: string;
}

// Place puts a drawing at a spot of a larger one, at a scale.
export function place(drawing: Drawing, x: number, y: number, scale = 1): string {
  return `<g transform="translate(${String(x)} ${String(y)}) scale(${String(scale)})">\n${drawing.body}\n</g>`;
}

// Document writes a drawing as an SVG file of its size, with the fonts its text uses cut to its characters.
export async function document(drawing: Drawing): Promise<string> {
  const { width, height, body } = drawing;
  const words = body
    .replaceAll(/<[^>]*>/g, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
  const families = (["sans", "mono"] as const).filter((family) => body.includes(stack(family)));
  // Text keeps every character as it is, so code and terminal output show their own characters.
  const plain = "text{font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0}";
  const style = families.length === 0 ? "" : `<style>${await embed(words, families)}${plain}</style>\n`;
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

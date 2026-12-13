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

// Document writes a drawing as an SVG file of its size.
export function document(drawing: Drawing): string {
  const { width, height } = drawing;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">\n${drawing.body}\n</svg>\n`;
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

import { readFileSync } from "node:fs";
import * as hb from "harfbuzzjs";
import subsetFont from "subset-font";
import { fallbacks, file, license, name, type Fallback, type Family, type Type } from "./families.ts";

// A face is one font file of the copied artwork: its data and its shaping face.
interface Face {
  readonly data: Buffer;
  readonly face: hb.Face;
}

const artwork = new URL("../../artwork/", import.meta.url);

// Load reads the font file the style names for a family.
function load(family: Family): Face {
  const data = readFileSync(new URL(file(family), artwork));
  return { data, face: new hb.Face(new hb.Blob(data)) };
}

const faces: Record<Family, Face> = { sans: load("sans"), mono: load("mono") };

// FontFile gives the font file of a family as the style ships it, for outputs that carry the font along.
export function fontFile(family: Family): Buffer {
  return faces[family].data;
}

// FontLicense gives the license a family's font ships under, which goes wherever the font goes.
export function fontLicense(family: Family): Buffer {
  return readFileSync(new URL(license(family), artwork));
}

const fonts = new Map<string, hb.Font>();

// Font holds one font of a family at a weight, made once.
function font(family: Family, weight: number): hb.Font {
  const key = `${family} ${String(weight)}`;
  const found = fonts.get(key);
  // A font made before serves again.
  if (found !== undefined) {
    return found;
  }
  const made = new hb.Font(faces[family].face);
  const variation = hb.Variation.fromString(`wght=${String(weight)}`);
  // The weight sets the font's one axis.
  if (variation !== undefined) {
    made.setVariations([variation]);
  }
  fonts.set(key, made);
  return made;
}

// Text sets every character on its own, as the drawings ask of the browser too.
const plain = [new hb.Feature("liga", 0), new hb.Feature("calt", 0)];

// Measure gives the width of a line of text in pixels as the font shapes it.
export function measure(words: string, type: Type): number {
  const buffer = new hb.Buffer();
  buffer.addText(words);
  buffer.guessSegmentProperties();
  hb.shape(font(type.family, type.weight), buffer, plain);
  const units = buffer.getGlyphPositions().reduce((sum, each) => sum + each.xAdvance, 0);
  return (units * type.size) / faces[type.family].face.upem;
}

// Spans reads a CSS unicode range, single code points and spans alike, as the first and last code point of each.
export function spans(range: string): [number, number][] {
  return range.split(",").map((part) => {
    const [first = "", last = first] = part.trim().replace(/^U\+/i, "").split("-");
    return [Number.parseInt(first, 16), Number.parseInt(last, 16)];
  });
}

// Within keeps the characters of a text that a fallback's range holds.
function within(text: string, fallback: Fallback): string {
  const ranges = spans(fallback.unicodeRange);
  return [...new Set(text)].filter((each) => ranges.some(([first, last]) => (each.codePointAt(0) ?? -1) >= first && (each.codePointAt(0) ?? -1) <= last)).join("");
}

const fallbackFiles = new Map<string, Buffer>();

// FallbackData reads a fallback's font file once.
function fallbackData(fallback: Fallback): Buffer {
  const found = fallbackFiles.get(fallback.file);
  // A file read before serves again.
  if (found !== undefined) {
    return found;
  }
  const data = readFileSync(new URL(fallback.file, artwork));
  fallbackFiles.set(fallback.file, data);
  return data;
}

// Face writes one embedded font face, cut to the characters it draws.
async function face(data: Buffer, text: string, family: string, descriptors: string): Promise<string> {
  const cut = await subsetFont(data, text, { targetFormat: "woff2" });
  return `@font-face{font-family:'${family}';${descriptors}src:url(data:font/woff2;base64,${cut.toString("base64")}) format('woff2')}`;
}

// Embed writes the font faces a drawing names, each cut to the characters of its text, and the fallbacks for the
// characters a family's font lacks, each cut to the characters of its range and at its one weight, so the drawing
// shows the same on any machine.
export async function embed(text: string, families: readonly Family[]): Promise<string> {
  const rules = await Promise.all(
    families.flatMap((family) => [
      face(faces[family].data, text, name(family), "font-weight:100 900;"),
      ...fallbacks(family)
        .filter((fallback) => within(text, fallback) !== "")
        .map((fallback) => face(fallbackData(fallback), within(text, fallback), fallback.family, `font-weight:${String(fallback.weight)};unicode-range:${fallback.unicodeRange};`)),
    ]),
  );
  return rules.join("");
}

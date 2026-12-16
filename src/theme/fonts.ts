import { readFileSync } from "node:fs";
import * as hb from "harfbuzzjs";
import subsetFont from "subset-font";

// The fonts of the ASE style: Geist for names and running text, Geist Mono for types, code and terminals.
export type Family = "sans" | "mono";

// A type is a family at a size and a weight, which sets one line of text.
export interface Type {
  readonly family: Family;
  readonly size: number;
  readonly weight: number;
}

// A face is one font file of the copied artwork: its family name, its data, and its units per em.
interface Face {
  readonly name: string;
  readonly fallback: string;
  readonly data: Buffer;
  readonly face: hb.Face;
}

const artwork = new URL("../../artwork/", import.meta.url);

// Load reads the font file the style names for a family.
function load(family: Family, fallback: string): Face {
  const tokens = JSON.parse(readFileSync(new URL("brand/style/tokens.json", artwork), "utf8")) as {
    fonts: Record<Family, { family: string; file: string }>;
  };
  const { family: name, file } = tokens.fonts[family];
  const data = readFileSync(new URL(file, artwork));
  return { name, fallback, data, face: new hb.Face(new hb.Blob(data)) };
}

// The types of the style, each a family at a size and a weight.
export const types = (() => {
  const tokens = JSON.parse(readFileSync(new URL("brand/style/tokens.json", artwork), "utf8")) as {
    type: Record<"body" | "caption" | "name" | "title", { font: Family; size: number; weight: number }>;
  };
  const pick = (name: keyof typeof tokens.type): Type => {
    const { font, size, weight } = tokens.type[name];
    return { family: font, size, weight };
  };
  return { body: pick("body"), caption: pick("caption"), name: pick("name"), title: pick("title") } as const;
})();

const faces: Record<Family, Face> = {
  sans: load("sans", "ui-sans-serif, system-ui, sans-serif"),
  mono: load("mono", "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"),
};

// Stack names a family first and the fonts a viewer falls back on after it.
export function stack(family: Family): string {
  return `'${faces[family].name}', ${faces[family].fallback}`;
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

// Embed writes the font faces a drawing names, each cut to the characters of its text, so the drawing shows the same
// on any machine.
export async function embed(text: string, families: readonly Family[]): Promise<string> {
  const rules = await Promise.all(
    families.map(async (family) => {
      const cut = await subsetFont(faces[family].data, text, { targetFormat: "woff2" });
      return `@font-face{font-family:'${faces[family].name}';font-weight:100 900;src:url(data:font/woff2;base64,${cut.toString("base64")}) format('woff2')}`;
    }),
  );
  return rules.join("");
}

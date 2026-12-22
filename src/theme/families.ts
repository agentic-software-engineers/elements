import style from "../../artwork/brand/style/tokens.json" with { type: "json" };

// The fonts of the ASE style: Geist for names and running text, Geist Mono for types, code and terminals.
export type Family = "sans" | "mono";

// A type is a family at a size and a weight, which sets one line of text.
export interface Type {
  readonly family: Family;
  readonly size: number;
  readonly weight: number;
}

// A fallback is a font at one weight that draws the characters of its range that a family's own font lacks.
export interface Fallback {
  readonly family: string;
  readonly file: string;
  readonly weight: number;
  readonly license: string;
  readonly unicodeRange: string;
}

// The parts of the style the families read, as artwork writes them.
interface Tokens {
  readonly fonts: Record<Family, { readonly family: string; readonly file: string; readonly license: string }>;
  readonly fallbacks: Partial<Record<Family, readonly Fallback[]>>;
  readonly type: Record<"body" | "caption" | "name" | "title", { readonly font: Family; readonly size: number; readonly weight: number }>;
}

const tokens = style as unknown as Tokens;

// The fonts of the viewer's system for each family.
const system: Record<Family, string> = {
  sans: "ui-sans-serif, system-ui, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};

// Name gives the font family name the style sets for a family.
export function name(family: Family): string {
  return tokens.fonts[family].family;
}

// File gives the font file of a family, relative to the artwork copy.
export function file(family: Family): string {
  return tokens.fonts[family].file;
}

// License gives the license file of a family's font, relative to the artwork copy.
export function license(family: Family): string {
  return tokens.fonts[family].license;
}

// Fallbacks gives the fonts artwork sets for a family's missing characters, in the order a viewer tries them.
export function fallbacks(family: Family): readonly Fallback[] {
  return tokens.fallbacks[family] ?? [];
}

// Stack names a family first, then the fonts artwork sets for its missing characters, then the fonts a viewer falls
// back on after them.
export function stack(family: Family): string {
  const named = [...new Set([name(family), ...fallbacks(family).map((each) => each.family)])].map((each) => `'${each}'`);
  return `${named.join(", ")}, ${system[family]}`;
}

// Pick reads one type of the style.
function pick(type: keyof Tokens["type"]): Type {
  const { font, size, weight } = tokens.type[type];
  return { family: font, size, weight };
}

// The types of the style, each a family at a size and a weight.
export const types = { body: pick("body"), caption: pick("caption"), name: pick("name"), title: pick("title") } as const;

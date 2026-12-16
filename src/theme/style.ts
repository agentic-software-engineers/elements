import { readFileSync } from "node:fs";

// The artwork folder holds a copy of the ASE style and icons at the artwork commit its commit file names, two levels
// up from this module both in the sources and in the built package.
const artwork = new URL("../../artwork/", import.meta.url);

// A kind is what an element is at run time, drawn with the icon of its name and described by its use.
export interface Kind {
  readonly icon: string;
  readonly use: string;
}

// Kinds reads the kinds of the style, each with an icon of the icon set.
function read(): ReadonlyMap<string, Kind> {
  const tokens: unknown = JSON.parse(readFileSync(new URL("brand/style/tokens.json", artwork), "utf8"));
  const found = typeof tokens === "object" && tokens !== null && "kinds" in tokens ? tokens.kinds : undefined;
  // The style lists its kinds as a mapping of names.
  if (typeof found !== "object" || found === null) {
    throw new Error("artwork/brand/style/tokens.json: kinds is not a mapping");
  }
  return new Map(
    Object.entries(found).map(([name, value]: [string, unknown]): [string, Kind] => {
      // Each kind names its icon and its use.
      if (typeof value !== "object" || value === null || !("icon" in value) || !("use" in value) || typeof value.icon !== "string" || typeof value.use !== "string") {
        throw new Error(`artwork/brand/style/tokens.json: kinds.${name} is not an icon and a use`);
      }
      return [name, { icon: value.icon, use: value.use }];
    }),
  );
}

// The kinds an element may name, in the order the style lists them.
export const kinds = read();


// The two modes a drawing comes in, for a light page and a dark one.
export type Mode = "light" | "dark";
export const modes: readonly Mode[] = ["light", "dark"];

// A palette is the colors of the roles of one mode.
export interface Palette {
  readonly canvas: string;
  readonly surface: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly accentStroke: string;
  readonly accentText: string;
  readonly accentFill: string;
  readonly accentOpacity: number;
}

// The parts of the style the drawings read, as artwork writes them.
interface Tokens {
  readonly modes: Record<Mode, Record<string, { readonly value: string; readonly opacity?: number }>>;
  readonly stroke: { readonly width: number; readonly hairline: number };
  readonly radius: { readonly element: number; readonly chip: number };
  readonly icon: { readonly size: number; readonly set: string };
  readonly depth: { readonly base: number; readonly step: number };
  readonly lines: { readonly arrow: { readonly leg: number } };
  readonly ansi: Record<Mode, Record<string, string>>;
}

const tokens = JSON.parse(readFileSync(new URL("brand/style/tokens.json", artwork), "utf8")) as Tokens;

// Palette reads the colors of a mode.
export function palette(mode: Mode): Palette {
  const roles = tokens.modes[mode];
  // Value reads the color of a role the style names.
  const value = (role: string): string => {
    const found = roles[role];
    // Every role the drawings use stands in the style.
    if (found === undefined) {
      throw new Error(`artwork/brand/style/tokens.json: modes.${mode}.${role} is missing`);
    }
    return found.value;
  };
  return {
    canvas: value("canvas"),
    surface: value("surface"),
    ink: value("ink"),
    muted: value("muted"),
    line: value("line"),
    accentStroke: value("accentStroke"),
    accentText: value("accentText"),
    accentFill: value("accentFill"),
    accentOpacity: roles["accentFill"]?.opacity ?? 1,
  };
}

// A role is one named color of a mode, with the share of it a fill shows.
export interface Role {
  readonly name: string;
  readonly value: string;
  readonly opacity: number;
}

// Roles reads every color of a mode in the order the style lists them.
export function roles(mode: Mode): readonly Role[] {
  return Object.entries(tokens.modes[mode]).map(([name, { value, opacity }]) => ({ name, value, opacity: opacity ?? 1 }));
}

// A terminal is the colors a screen draws in for a mode: its default text, its page, and the 16 named colors.
export interface Terminal {
  readonly foreground: string;
  readonly background: string;
  readonly named: readonly string[];
}

// Terminal reads the colors of the screens of a mode, each named color a role of the mode or a color of its own,
// on the surface a screen's window shows.
export function terminal(mode: Mode): Terminal {
  const map = tokens.ansi[mode];
  // Color reads an entry of the map as a role of the mode or a color of its own.
  const color = (key: string): string => {
    const entry = map[key];
    // Every entry a screen uses stands in the map.
    if (entry === undefined) {
      throw new Error(`artwork/brand/style/tokens.json: ansi.${mode}.${key} is missing`);
    }
    return entry.startsWith("#") ? entry : (tokens.modes[mode][entry]?.value ?? entry);
  };
  return {
    foreground: color("foreground"),
    background: palette(mode).surface,
    named: Array.from({ length: 16 }, (_, index) => color(String(index))),
  };
}

// The measures of the style: stroke widths, corner radii, the icon size, the depth shading and the arrow's legs.
export const measures = {
  stroke: tokens.stroke.width,
  hairline: tokens.stroke.hairline,
  radius: tokens.radius.element,
  chip: tokens.radius.chip,
  icon: tokens.icon.size,
  depth: tokens.depth,
  leg: tokens.lines.arrow.leg,
} as const;

// Icon reads the shapes of an icon of the set, drawn on a 16 pixel grid in the current color.
export function icon(name: string): string {
  const svg = readFileSync(new URL(`${tokens.icon.set}/${name}.svg`, artwork), "utf8");
  return svg
    .replace(/^<svg[^>]*>\s*/, "")
    .replace(/\s*<\/svg>\s*$/, "")
    .replaceAll(/\n\s*/g, "");
}

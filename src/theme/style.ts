// The artwork folder holds a copy of the ASE style at the artwork commit its commit file names, two levels up from
// this module both in the sources and in the built package, and the style comes in as a JSON module so it reads the
// same in Node and in a browser bundle.
import style from "../../artwork/brand/style/tokens.json" with { type: "json" };

// A kind is what an element is at run time, drawn with the icon of its name and described by its use.
export interface Kind {
  readonly icon: string;
  readonly use: string;
}

// Kinds reads the kinds of the style, each with an icon of the icon set.
function read(): ReadonlyMap<string, Kind> {
  const tokens: unknown = style;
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
  readonly grid: { readonly unit: number; readonly cell: number };
  readonly ansi: Record<Mode, Record<string, string>>;
  readonly window: WindowTokens;
}

// The parts of the window frame the style writes: roles of a mode by name, measures in pixels, and the lights as
// colors of their own.
interface WindowTokens {
  readonly bar: { readonly height: number; readonly padding: number; readonly fill: string; readonly rule: string };
  readonly lights: { readonly size: number; readonly gap: number } & Record<Mode, Lights>;
  readonly title: { readonly font: "sans" | "mono"; readonly size: number; readonly weight: number; readonly color: string };
  readonly radius: number;
  readonly border: string;
  readonly stroke: "width" | "hairline";
  readonly body: { readonly fill: string };
  readonly shadow: { readonly layers: readonly { readonly y: number; readonly blur: number; readonly depth: number }[] } & Record<Mode, string>;
}

// The three lights of a window's bar, each with the ring around it.
export interface Lights {
  readonly close: string;
  readonly minimize: string;
  readonly zoom: string;
  readonly closeRing: string;
  readonly minimizeRing: string;
  readonly zoomRing: string;
}

const tokens = style as unknown as Tokens;

// Role reads the color of a role a mode names.
export function role(mode: Mode, name: string): string {
  const found = tokens.modes[mode][name];
  // Every role the drawings use stands in the style.
  if (found === undefined) {
    throw new Error(`artwork/brand/style/tokens.json: modes.${mode}.${name} is missing`);
  }
  return found.value;
}

// Palette reads the colors of a mode.
export function palette(mode: Mode): Palette {
  const roles = tokens.modes[mode];
  const value = (name: string): string => role(mode, name);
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
// on the body a screen's window shows.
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
    background: role(mode, tokens.window.body.fill),
    named: Array.from({ length: 16 }, (_, index) => color(String(index))),
  };
}

// The measures of the style: the grid's unit and cell, stroke widths, corner radii, the icon size, the depth shading and the arrow's legs.
export const measures = {
  grid: tokens.grid,
  stroke: tokens.stroke.width,
  hairline: tokens.stroke.hairline,
  radius: tokens.radius.element,
  chip: tokens.radius.chip,
  icon: tokens.icon.size,
  depth: tokens.depth,
  leg: tokens.lines.arrow.leg,
} as const;

// The icon set the style draws with, as a folder of the artwork copy.
export const iconSet = tokens.icon.set;

// A window is the frame a screen shows in for a mode: the bar with its lights and title, the body, the border, and
// the layers of its shadow, each a color written out.
export interface Window {
  readonly bar: { readonly height: number; readonly padding: number; readonly fill: string; readonly rule: string };
  readonly lights: { readonly size: number; readonly gap: number; readonly colors: Lights };
  readonly title: { readonly family: "sans" | "mono"; readonly size: number; readonly weight: number; readonly color: string };
  readonly radius: number;
  readonly border: string;
  readonly stroke: number;
  readonly body: string;
  readonly shadow: readonly { readonly y: number; readonly blur: number; readonly color: string; readonly opacity: number }[];
}

// WindowStyle reads the window frame of a mode, its roles resolved to the mode's colors and its shadow's depths to shares.
export function windowStyle(mode: Mode): Window {
  const w = tokens.window;
  return {
    bar: { height: w.bar.height, padding: w.bar.padding, fill: role(mode, w.bar.fill), rule: role(mode, w.bar.rule) },
    lights: { size: w.lights.size, gap: w.lights.gap, colors: w.lights[mode] },
    title: { family: w.title.font, size: w.title.size, weight: w.title.weight, color: role(mode, w.title.color) },
    radius: w.radius,
    border: role(mode, w.border),
    stroke: tokens.stroke[w.stroke],
    body: role(mode, w.body.fill),
    shadow: w.shadow.layers.map((layer) => ({ y: layer.y, blur: layer.blur, color: role(mode, w.shadow[mode]), opacity: tokens.depth.base + layer.depth * tokens.depth.step })),
  };
}

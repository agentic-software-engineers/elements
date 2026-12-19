import { stack } from "../../theme/families.ts";
import { windowStyle, type Mode, type Window } from "../../theme/style.ts";
import { escape } from "../drawing/drawing.ts";

// Colors are the colors a window draws in: those of a mode, written out, or the theme's, as the --ase- variables of the
// page that shows the window, so one window follows the page between light and dark. The theme's colors reach a
// window that sits inline in the page, and an SVG shown as an image, as a README shows one, takes a mode.
export type Colors = Mode | "theme";

// Variable names a theme variable of the page.
export function variable(name: string): string {
  return `var(--ase-${name})`;
}

// WindowColors gives the window of the style in its colors, written out for a mode or named as the theme's
// variables, with the measures every mode shares.
export function windowColors(colors: Colors): Window {
  // A mode writes its colors out.
  if (colors !== "theme") {
    return windowStyle(colors);
  }
  const measures = windowStyle("light");
  const light = (name: string): string => variable(`window-lights-${name}`);
  return {
    ...measures,
    bar: { ...measures.bar, fill: variable("window-bar-fill"), rule: variable("window-bar-rule") },
    lights: {
      ...measures.lights,
      colors: { close: light("close"), minimize: light("minimize"), zoom: light("zoom"), closeRing: light("close-ring"), minimizeRing: light("minimize-ring"), zoomRing: light("zoom-ring") },
    },
    title: { ...measures.title, color: variable("window-title-color") },
    border: variable("window-border"),
    body: variable("window-body-fill"),
  };
}

// A light is one of the three circles at the start of a window's bar, with the ring around it.
export interface Light {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly fill: string;
  readonly ring: string;
  readonly stroke: number;
}

// Lights places the close, minimize and zoom lights in a window's bar, the ring drawn inside each light's size.
export function lights(style: Window): Light[] {
  const { size, gap, colors } = style.lights;
  return [
    [colors.close, colors.closeRing],
    [colors.minimize, colors.minimizeRing],
    [colors.zoom, colors.zoomRing],
  ].map(([fill = "", ring = ""], index) => ({
    cx: style.bar.padding + size / 2 + index * (size + gap),
    cy: style.bar.height / 2,
    r: (size - style.stroke) / 2,
    fill,
    ring,
    stroke: style.stroke,
  }));
}

// Shadow writes the layers of a window's shadow as a CSS box shadow, each layer its color at its share.
export function shadow(style: Window): string {
  return style.shadow.map((layer) => `0 ${String(layer.y)}px ${String(layer.blur)}px color-mix(in srgb, ${layer.color} ${String(Math.round(layer.opacity * 100))}%, transparent)`).join(", ");
}

// Number writes a measure for an attribute.
function n(value: number): string {
  return String(value);
}

// Chrome draws a window of a size as SVG: the body, the bar with its rounded top, the rule below the bar, the three
// lights, the title in the middle of the bar, and the border over all of it.
export function chrome(width: number, height: number, style: Window, title = ""): string[] {
  const inset = style.stroke / 2;
  const right = width - inset;
  const radius = style.radius - inset;
  const bar = style.bar.height;
  const top = `M${n(inset)} ${n(bar)}V${n(inset + radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(inset + radius)} ${n(inset)}H${n(right - radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(right)} ${n(inset + radius)}V${n(bar)}Z`;
  const circles = lights(style).map((light) => `<circle cx="${n(light.cx)}" cy="${n(light.cy)}" r="${n(light.r)}" fill="${light.fill}" stroke="${light.ring}" stroke-width="${n(light.stroke)}"/>`);
  const name =
    title === ""
      ? []
      : [
          `<text x="${n(width / 2)}" y="${n(bar / 2)}" text-anchor="middle" dominant-baseline="central" font-family="${stack(style.title.family)}" font-size="${n(style.title.size)}" font-weight="${n(style.title.weight)}" fill="${style.title.color}">${escape(title)}</text>`,
        ];
  return [
    `<rect x="${n(inset)}" y="${n(inset)}" width="${n(width - 2 * inset)}" height="${n(height - 2 * inset)}" rx="${n(radius)}" fill="${style.body}"/>`,
    `<path d="${top}" fill="${style.bar.fill}"/>`,
    `<path d="M${n(inset)} ${n(bar - inset)}H${n(right)}" stroke="${style.bar.rule}" stroke-width="${n(style.stroke)}"/>`,
    ...circles,
    ...name,
    `<rect x="${n(inset)}" y="${n(inset)}" width="${n(width - 2 * inset)}" height="${n(height - 2 * inset)}" rx="${n(radius)}" fill="none" stroke="${style.border}" stroke-width="${n(style.stroke)}"/>`,
  ];
}

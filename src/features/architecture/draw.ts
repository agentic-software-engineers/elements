import { readdir, readFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { label } from "../../components/connector/label.ts";
import { route, type Stroke } from "../../components/connector/route.ts";
import { place, type Drawing } from "../../components/drawing/drawing.ts";
import { box } from "../../components/node/box.ts";
import { glyph } from "../../components/node/icon.ts";
import { shape, tag, type Bounds } from "../../components/node/panel.ts";
import { caption, measure, text, title } from "../../components/text/text.ts";
import { blend } from "../../theme/neutral.ts";
import { kinds, measures, modes, palette, type Mode, type Palette } from "../../theme/style.ts";
import { parse as model, type Element, type Tag } from "./model.ts";
import { cell, parse as view, type Placed, type View } from "./view.ts";

// A picture is one view drawn, named for the file it goes to.
export interface Picture {
  readonly name: string;
  readonly drawing: Drawing;
}

// The name C4 gives each type of element, an external system apart from the systems it serves.
const types = {
  person: "Person",
  system: "Software System",
  external: "External Software System",
  container: "Container",
  component: "Component",
  node: "Deployment Node",
  infrastructure: "Infrastructure Node",
} as const;

// Detail writes the type of an element as C4 does, with its technology where it names one.
function detail(element: Element): string {
  const type = element.type === "system" && element.external === true ? types.external : types[element.type];
  return element.technology === undefined ? `[${type}]` : `[${type}: ${element.technology}]`;
}

// Picture finds the icon of an element's kind.
function picture(element: Element): string {
  return kinds.get(element.kind)?.icon ?? element.kind;
}

// A view keeps two cells of margin, its title and legend above what it places, the legend's rows two cells apart.
const margin = 2 * cell;
const titleY = margin + cell / 2;
const legendY = titleY + 3 * cell;
const row = 2 * cell;

// A line is how a relationship draws by its tags: traffic in the accent at full width, control dashed, and every
// other relationship as a plain hairline, each with its label saying what it does.
type Line = "plain" | "traffic" | "control";
const names: Record<Line, string> = { plain: "Relationship", traffic: "Traffic", control: "Control" };

// LineOf picks the line a relationship draws as, with traffic first where a line carries both.
function lineOf(tags: readonly Tag[]): Line {
  return tags.includes("traffic") ? "traffic" : tags.includes("control") ? "control" : "plain";
}

// StrokeOf gives the stroke of a line in a palette.
function strokeOf(line: Line, colors: Palette): Stroke {
  const leg = measures.leg;
  return line === "traffic"
    ? { color: colors.accentStroke, width: measures.stroke, dash: [], leg }
    : { color: colors.muted, width: measures.hairline, dash: line === "control" ? [4, 4] : [], leg };
}

// An entry of the legend draws its key in a 24 pixel spot and names it.
interface Entry {
  readonly key: (x: number, y: number) => string;
  readonly name: string;
}

// Legend lays out its entries in rows that fit a width, and returns them with the height they take.
function legend(entries: readonly Entry[], width: number, colors: Palette): { body: string; height: number } {
  const parts: string[] = [];
  let x = margin;
  let y = legendY;
  // Each entry follows the one before, on the next row where the row is full.
  for (const { key, name } of entries) {
    const room = 32 + Math.ceil(measure(name, caption));
    // A full row hands the entry to the next.
    if (x > margin && x + room > margin + width) {
      x = margin;
      y += row;
    }
    parts.push(key(x, y), text(x + 32, y, name, colors.muted, caption));
    x += room + 24;
  }
  return { body: parts.join("\n"), height: y - legendY + row };
}

// Inside tells whether a point lies within bounds.
function inside(bounds: Bounds, x: number, y: number): boolean {
  return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
}

// Draw turns a view into a drawing in a mode: panels from the outside in, each a shade deeper as it nests and the
// view's scope in the accent, the lines and their labels over them, the panels' chips over the lines, and the boxes
// on top.
export function draw(shown: View, mode: Mode): Drawing {
  const colors = palette(mode);
  const panels = shown.placed.filter((each) => each.holds);
  const leaves = shown.placed.filter((each) => !each.holds);
  const scoped = (placed: Placed): boolean =>
    placed.element.id === shown.scope || (placed.holds && placed.element.type === "system" && placed.element.external !== true);
  const fills = new Map<string, string>();
  // Each panel lays its shade over its parent's fill, parents first as the view orders them.
  for (const each of panels) {
    const under = fills.get(each.parent ?? "") ?? colors.canvas;
    const share = measures.depth.base + measures.depth.step * each.depth;
    fills.set(each.element.id, scoped(each) ? blend(under, colors.accentFill, colors.accentOpacity) : each.depth === 0 ? under : blend(under, colors.muted, share));
  }
  // Beneath finds the fill under a point: the innermost panel holding it, or the canvas.
  const beneath = (x: number, y: number): string => {
    const holding = panels.filter((each) => inside(each, x, y)).at(-1);
    return holding === undefined ? colors.canvas : (fills.get(holding.element.id) ?? colors.canvas);
  };
  // Within tells whether an element stands inside the scope, where its icon takes the accent.
  const within = (placed: Placed): boolean => {
    let found: Placed | undefined = placed;
    // Each step goes one placed parent out.
    while (found !== undefined) {
      // The scope or a system in view holds it.
      if (scoped(found)) {
        return true;
      }
      const parent: string | undefined = found.parent;
      found = shown.placed.find((each) => each.element.id === parent);
    }
    return false;
  };
  const hair = { width: measures.hairline, dash: [], radius: measures.radius };
  const lines = (["plain", "traffic", "control"] as const).filter((line) => shown.routes.some((each) => lineOf(each.tags) === line));
  const used = [...new Set(shown.placed.map((each) => each.element.kind))].sort();
  const nests = panels.some((each) => !scoped(each) && each.depth > 0);
  const scope = panels.find(scoped);
  const outside = leaves.some((each) => each.element.external === true);
  const swatch = (fill: string, stroke: string, dash: readonly number[], width = measures.hairline) => (x: number, y: number) =>
    shape({ x, y: y - 7, width: 24, height: 14 }, { fill, stroke, width, dash, radius: measures.chip });
  const entries: Entry[] = [
    ...(nests ? [{ key: swatch(blend(colors.canvas, colors.muted, measures.depth.base + measures.depth.step), colors.line, []), name: "Boundary, deeper as it nests" }] : []),
    ...(scope === undefined ? [] : [{ key: swatch(blend(colors.canvas, colors.accentFill, colors.accentOpacity), colors.accentStroke, [], measures.stroke), name: scope.element.name }]),
    ...(outside ? [{ key: swatch(colors.surface, colors.muted, [4, 4]), name: types.external }] : []),
    ...used.map((kind) => ({ key: (x: number, y: number) => glyph(kinds.get(kind)?.icon ?? kind, x + 4, y - 8, 16, colors.muted), name: kind })),
    ...lines.map((line) => ({ key: (x: number, y: number) => route([{ x, y }, { x: x + 24, y }], strokeOf(line, colors)), name: names[line] })),
  ];
  const key = legend(entries, Math.max(shown.width, 640), colors);
  const top = legendY + key.height;
  const width = margin + Math.max(shown.width, 640) + margin;
  const height = top + shown.height + margin;
  const ink = (placed: Placed) => ({ ink: colors.ink, muted: colors.muted, accent: within(placed) ? colors.accentStroke : colors.muted });
  const content = [
    ...panels.map((each) =>
      shape(each, {
        fill: fills.get(each.element.id) ?? colors.canvas,
        stroke: scoped(each) ? colors.accentStroke : colors.line,
        width: scoped(each) ? measures.stroke : measures.hairline,
        dash: [],
        radius: measures.radius,
      }),
    ),
    ...shown.routes.map((each) => route(each.points, strokeOf(lineOf(each.tags), colors))),
    ...shown.routes.map((each) =>
      label(
        each.label,
        each.label.lines,
        each.label.technology,
        beneath(each.label.x + each.label.width / 2, each.label.y + each.label.height / 2),
        colors.ink,
        colors.muted,
      ),
    ),
    ...panels.map((each) =>
      tag(each, { icon: picture(each.element), name: each.element.name, detail: detail(each.element), fill: colors.canvas, radius: measures.chip, ...ink(each) }),
    ),
    ...leaves.map((each) =>
      box(
        each,
        { icon: picture(each.element), name: each.element.name, detail: detail(each.element), description: each.element.description },
        { fill: colors.surface, stroke: each.element.external === true ? colors.muted : colors.line, ...hair, dash: each.element.external === true ? [4, 4] : [] },
        ink(each),
        measures.icon,
      ),
    ),
  ].join("\n");
  const body = [
    `<rect width="${String(width)}" height="${String(height)}" fill="${colors.canvas}"/>`,
    text(margin, titleY, shown.title, colors.ink, title),
    key.body,
    place({ width: shown.width, height: shown.height, body: content }, margin, top),
  ].join("\n");
  return { width, height, body };
}

// Pictures draws an architecture folder: its model.yaml and one picture for each view in its views folder, in the
// order of their names.
export async function pictures(folder: string): Promise<Picture[]> {
  const read = model(await readFile(join(folder, "model.yaml"), "utf8"));
  const files = (await readdir(join(folder, "views"))).filter((file) => [".yaml", ".yml"].includes(extname(file))).sort();
  return Promise.all(
    files.map(async (file) => {
      const name = basename(file, extname(file));
      const shown = view(await readFile(join(folder, "views", file), "utf8"), read, `views/${file}`);
      return modes.map((mode) => ({ name: `${name}.${mode}`, drawing: draw(shown, mode) }));
    }),
  ).then((each) => each.flat());
}

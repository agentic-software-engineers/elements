import { readdir, readFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { label } from "../../components/connector/label.ts";
import { route, type Stroke } from "../../components/connector/route.ts";
import { background, place, type Drawing } from "../../components/drawing/drawing.ts";
import { box } from "../../components/node/box.ts";
import { panel, tag, type Bounds } from "../../components/node/panel.ts";
import { caption, measure, text, title } from "../../components/text/text.ts";
import { blend, neutral } from "../../theme/neutral.ts";
import { colors } from "../../theme/tokens.ts";
import { parse as model, type Element, type Tag } from "./model.ts";
import { cell, parse as view, type View } from "./view.ts";

// A picture is one view drawn, named for the file it goes to.
export interface Picture {
  readonly name: string;
  readonly drawing: Drawing;
}

// A look is how one type of element draws: the name C4 gives the type and its color of the theme.
interface Look {
  readonly name: string;
  readonly color: string;
}

// Every type of element has one look, in this order in the legend.
const looks = {
  person: { name: "Person", color: colors.signalTeal },
  system: { name: "Software System", color: colors.deepOcean },
  external: { name: "External Software System", color: neutral.caption },
  container: { name: "Container", color: colors.oceanBlue },
  component: { name: "Component", color: colors.currentCyan },
  node: { name: "Deployment Node", color: neutral.text },
  infrastructure: { name: "Infrastructure Node", color: colors.foam },
} as const satisfies Record<string, Look>;

// LookOf finds the look of an element, an external system apart from the system it serves.
function lookOf(element: Element): Look {
  return element.type === "system" && element.external === true ? looks.external : looks[element.type];
}

// Detail writes the type of an element as C4 does, with its technology where it names one.
function detail(element: Element): string {
  const { name } = lookOf(element);
  return element.technology === undefined ? `[${name}]` : `[${name}: ${element.technology}]`;
}

// A view keeps two cells of margin, its title and legend above what it places.
const margin = 2 * cell;
const titleY = margin + cell / 2;
const legendY = titleY + 3 * cell;
const top = legendY + 2 * cell;

// The share each panel moves its parent's fill toward its own color.
const wash = 0.05;

// A kind of line is how a relationship draws by its tags: traffic in the accent, control dashed, and every other
// relationship as a plain arrow, each with its label saying what it does.
interface Kind {
  readonly name: string;
  readonly stroke: Stroke;
}

const kinds = {
  plain: { name: "Relationship", stroke: { color: neutral.caption, dashed: false, arrow: true } },
  traffic: { name: "Traffic", stroke: { color: colors.currentCyan, dashed: false, arrow: true } },
  control: { name: "Control", stroke: { color: neutral.caption, dashed: true, arrow: true } },
} as const satisfies Record<string, Kind>;

// KindOf picks the kind a line draws as, with traffic first where a line carries both.
function kindOf(tags: readonly Tag[]): Kind {
  return tags.includes("traffic") ? kinds.traffic : tags.includes("control") ? kinds.control : kinds.plain;
}

// Legend lays out a key for every look and every kind of line the view shows, side by side, and returns it with its
// width.
function legend(shown: readonly Look[], lines: readonly Kind[]): { body: string; width: number } {
  const parts: string[] = [];
  let x = margin;
  // Each look shows its outline and its name.
  for (const each of shown) {
    parts.push(
      `<rect x="${String(x)}" y="${String(legendY - cell / 2)}" width="24" height="16" rx="4" fill="${blend(neutral.page, each.color, wash)}" stroke="${each.color}" stroke-width="1.5"/>`,
      text(x + 32, legendY, each.name, neutral.caption, caption),
    );
    x += 32 + Math.ceil(measure(each.name, caption)) + 24;
  }
  // Each kind of line shows its arrow and what it stands for.
  for (const { name, stroke } of lines) {
    parts.push(route([{ x, y: legendY }, { x: x + 24, y: legendY }], stroke), text(x + 32, legendY, name, neutral.caption, caption));
    x += 32 + Math.ceil(measure(name, caption)) + 24;
  }
  return { body: parts.join("\n"), width: x - 24 };
}

// Inside tells whether a point lies within bounds.
function inside(bounds: Bounds, x: number, y: number): boolean {
  return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
}

// Draw turns a view into a drawing: panels from the outside in, the lines and their labels over them, the panels'
// names over the lines, and the boxes on top.
export function draw(shown: View, name: string): Drawing {
  const used = Object.values(looks).filter((each) => shown.placed.some((placed) => lookOf(placed.element) === each));
  const lines = Object.values(kinds).filter((each) => shown.routes.some((route) => kindOf(route.tags) === each));
  const key = legend(used, lines);
  const width = Math.max(margin + shown.width + margin, key.width + margin);
  const height = top + shown.height + margin;
  const panels = shown.placed.filter((each) => each.holds);
  const fills = new Map<string, string>();
  // Each panel takes its parent's fill a shade toward its own color, parents first as the view orders them.
  for (const each of panels) {
    fills.set(each.element.id, blend(fills.get(each.parent ?? "") ?? neutral.page, lookOf(each.element).color, wash));
  }
  const fill = (id: string): string => fills.get(id) ?? neutral.page;
  // Beneath finds the fill under a point: the innermost panel holding it, or the page.
  const beneath = (x: number, y: number): string => {
    const holding = panels.filter((each) => inside(each, x, y)).at(-1);
    return holding === undefined ? neutral.page : fill(holding.element.id);
  };
  const content = [
    ...panels.map((each) => panel(each, lookOf(each.element).color, fill(each.element.id))),
    ...shown.routes.map((each) => route(each.points, kindOf(each.tags).stroke)),
    ...shown.routes.map((each) =>
      label(each.label, each.label.lines, each.label.technology, beneath(each.label.x + each.label.width / 2, each.label.y + each.label.height / 2)),
    ),
    ...panels.map((each) => tag(each, each.element.name, detail(each.element), lookOf(each.element).color, fill(each.element.id))),
    ...shown.placed
      .filter((each) => !each.holds)
      .map((each) => box(each, { name: each.element.name, detail: detail(each.element), description: each.element.description }, lookOf(each.element).color)),
  ].join("\n");
  const body = [
    background(width, height, name, neutral.page, neutral.border),
    text(margin, titleY, shown.title, colors.foam, title),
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
      return { name, drawing: draw(shown, name) };
    }),
  );
}

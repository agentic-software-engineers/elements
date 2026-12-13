import { readdir, readFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { route, type Stroke } from "../../components/connector/route.ts";
import { background, place, type Drawing } from "../../components/drawing/drawing.ts";
import { box } from "../../components/node/box.ts";
import { panel, tag } from "../../components/node/panel.ts";
import { heading, text } from "../../components/text/text.ts";
import { blend, neutral } from "../../theme/neutral.ts";
import { colors } from "../../theme/tokens.ts";
import { parse as model, type Kind, type Line } from "./model.ts";
import { cell, parse as view, type View } from "./view.ts";

// A picture is one view drawn, named for the file it goes to.
export interface Picture {
  readonly name: string;
  readonly drawing: Drawing;
}

// A view keeps two cells of margin, its title and legend above what it places.
const margin = 2 * cell;
const titleY = margin + cell / 2;
const legendY = titleY + 3 * cell;
const top = legendY + 2 * cell;

// The share each panel moves its parent's fill toward its own color.
const wash = 0.05;

// How each line draws: traffic flows along a solid arrow, control steers along a dashed line.
const strokes: Readonly<Record<Line, Stroke>> = {
  traffic: { color: neutral.caption, dashed: false, arrow: true },
  control: { color: neutral.caption, dashed: true, arrow: false },
};

// Legend lays out a key for every kind and line the view shows, side by side, and returns it with its width.
function legend(kinds: readonly Kind[], lines: readonly Line[]): { body: string; width: number } {
  const parts: string[] = [];
  let x = margin;
  // Each kind shows its outline and its name.
  for (const kind of kinds) {
    parts.push(
      `<rect x="${String(x)}" y="${String(legendY - cell / 2)}" width="24" height="16" rx="4" fill="${blend(neutral.page, kind.color, wash)}" stroke="${kind.color}" stroke-width="1.5"/>`,
      text(x + 32, legendY, kind.name, neutral.caption),
    );
    x += 32 + kind.name.length * 8 + 24;
  }
  // Each line shows its stroke and its name.
  for (const line of lines) {
    parts.push(route([{ x, y: legendY }, { x: x + 24, y: legendY }], strokes[line]), text(x + 32, legendY, line, neutral.caption));
    x += 32 + line.length * 8 + 24;
  }
  return { body: parts.join("\n"), width: x - 24 };
}

// Draw turns a view into a drawing: panels from the outside in, the lines over them, and the boxes on top.
export function draw(shown: View, name: string): Drawing {
  const lines = (["traffic", "control"] as const).filter((line) => shown.routes.some((each) => each.relationship.line === line));
  const key = legend(shown.kinds, lines);
  const width = Math.max(margin + shown.width + margin, key.width + margin);
  const height = top + shown.height + margin;
  const panels = shown.placed.filter((each) => each.holds);
  const fills = new Map<string, string>();
  // Each panel takes its parent's fill a shade toward its own color, parents first as the view orders them.
  for (const each of panels) {
    fills.set(each.element.id, blend(fills.get(each.parent ?? "") ?? neutral.page, each.element.kind.color, wash));
  }
  const fill = (id: string): string => fills.get(id) ?? neutral.page;
  const content = [
    ...panels.map((each) => panel(each, each.element.kind.color, fill(each.element.id))),
    ...shown.routes.map((each) => route(each.points, strokes[each.relationship.line])),
    ...panels.map((each) => tag(each, each.element.name, each.element.kind.color, fill(each.element.id))),
    ...shown.placed
      .filter((each) => !each.holds)
      .map((each) => {
        const { kind, technology, name: called, description } = each.element;
        const detail = technology === undefined ? `[${kind.name}]` : `[${kind.name}: ${technology}]`;
        return box(each, { name: called, detail, ...(description === undefined ? {} : { description }) }, kind.color);
      }),
  ].join("\n");
  const body = [
    background(width, height, name, neutral.page, neutral.border),
    text(margin, titleY, shown.title, colors.foam, { bold: true, type: heading }),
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

import type { Point } from "../../components/connector/elbow.ts";
import type { Bounds } from "../../components/node/panel.ts";
import { needs } from "../../components/node/box.ts";
import { body, caption, measure, wrap } from "../../components/text/text.ts";
import { measures } from "../../theme/style.ts";
import type { Element, Model, Relationship, Tag } from "./model.ts";
import { Reader, type Fields } from "./reader.ts";

// One cell of the grid every view is placed on, in pixels.
export const cell = 16;

// The kinds of view C4 draws: a system in its context, the containers of a system, the components of a container,
// and a deployment.
export type Kind = "context" | "container" | "component" | "deployment";

// The kinds a view file may name.
const kinds: readonly string[] = ["component", "container", "context", "deployment"] satisfies Kind[];

// A placed element stands at its bounds in pixels from the top left of the view, inside the nearest of its
// parents the view places too. One that holds others draws as a panel, any other as a box.
export interface Placed extends Bounds {
  readonly element: Element;
  readonly parent?: string;
  readonly depth: number;
  readonly holds: boolean;
}

// A label names what a line does in its lines of text, and how in the lines of its technology, at its bounds.
export interface Label extends Bounds {
  readonly lines: readonly string[];
  readonly technology: readonly string[];
}

// A route is one line of the view: the placed elements it joins, the tags of the relationships it stands for, the
// points it runs through, and its label.
export interface Route {
  readonly from: string;
  readonly to: string;
  readonly tags: readonly Tag[];
  readonly points: readonly Point[];
  readonly label: Label;
}

// An exclusion names one relationship of the model a view leaves out, by the elements at its ends.
export interface Exclusion {
  readonly from: string;
  readonly to: string;
}

// A view is one picture of the model: its kind and title, the element its scope names where the scope is an element,
// the deployment it shows where it is a deployment view, the relationships it leaves out, what it places, and the
// lines between them.
export interface View {
  readonly kind: Kind;
  readonly title: string;
  readonly scope?: string;
  readonly environment?: string;
  readonly excluded: readonly Exclusion[];
  readonly placed: readonly Placed[];
  readonly routes: readonly Route[];
  readonly width: number;
  readonly height: number;
}

// A spot on the grid as the view file writes it, before it turns into pixels.
interface Spot {
  readonly element: Element;
  readonly at: readonly [number, number];
  readonly size: readonly [number, number];
}

// A scene is what a view of a kind and scope may place, by id, with its title.
interface Scene {
  readonly title: string;
  readonly members: ReadonlyMap<string, Element>;
  readonly relationships: readonly Relationship[];
  readonly deployment: boolean;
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
export function detail(element: Element): string {
  const type = element.type === "system" && element.external === true ? types.external : types[element.type];
  return element.technology === undefined ? `[${type}]` : `[${type}: ${element.technology}]`;
}

// A label wraps its text to this width, over as many lines as it takes.
const labelWidth = 160;

// A label keeps this much room around it.
const clearance = cell / 4;

// Overlaps tells whether two bounds share any area.
function overlaps(a: Bounds, b: Bounds): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// Snap moves a length to the nearest half cell, so lines meet the grid.
function snap(length: number): number {
  return Math.round(length / (cell / 2)) * (cell / 2);
}

// Straight joins two bounds by the shortest route, a straight line where they face each other and a step through
// the middle of the gap otherwise.
function straight(a: Bounds, b: Bounds): Point[] {
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.width, b.x + b.width);
  // Bounds above one another join by a vertical line in the middle of what they share.
  if (left < right) {
    const x = snap((left + right) / 2);
    return b.y >= a.y + a.height ? [{ x, y: a.y + a.height }, { x, y: b.y }] : [{ x, y: a.y }, { x, y: b.y + b.height }];
  }
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  // Bounds beside one another join by a horizontal line in the middle of what they share.
  if (top < bottom) {
    const y = snap((top + bottom) / 2);
    return b.x >= a.x + a.width ? [{ x: a.x + a.width, y }, { x: b.x, y }] : [{ x: a.x, y }, { x: b.x + b.width, y }];
  }
  const from = snap(a.x + a.width / 2);
  const to = snap(b.x + b.width / 2);
  const below = b.y >= a.y + a.height;
  const start = below ? a.y + a.height : a.y;
  const end = below ? b.y : b.y + b.height;
  const middle = snap((start + end) / 2);
  return [
    { x: from, y: start },
    { x: from, y: middle },
    { x: to, y: middle },
    { x: to, y: end },
  ];
}

// Side finds where a line toward a point leaves or enters bounds: through the top or bottom when the point stands
// above or below them, through a side when it stands beside them.
function side(bounds: Bounds, toward: Point): Point | undefined {
  const { x, y, width, height } = bounds;
  // A point above or below meets the bounds at its own x.
  if (toward.x > x && toward.x < x + width && (toward.y < y || toward.y > y + height)) {
    return { x: toward.x, y: toward.y < y ? y : y + height };
  }
  // A point to the left or right meets the bounds at its own y.
  if (toward.y > y && toward.y < y + height && (toward.x < x || toward.x > x + width)) {
    return { x: toward.x < x ? x : x + width, y: toward.y };
  }
  return undefined;
}

// Centre finds the middle of the longest step of a route, where its label reads best.
function centre(points: readonly Point[]): Point {
  let best = { x: 0, y: 0 };
  let longest = -1;
  // Each step of the route is a candidate.
  for (const [index, point] of points.entries()) {
    const next = points[index + 1];
    const length = next === undefined ? -1 : Math.abs(next.x - point.x) + Math.abs(next.y - point.y);
    // A longer step takes the label.
    if (next !== undefined && length > longest) {
      longest = length;
      best = { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 };
    }
  }
  return best;
}

// Scene picks what a view of a kind may place around its scope, as C4 scopes each kind of diagram.
function scene(reader: Reader, model: Model, kind: Kind, scope: string): Scene {
  const all = [...model.elements.values()];
  const around = all.filter((each) => each.type === "person" || each.type === "system");
  const named = model.elements.get(scope);
  const members = (elements: readonly Element[]): Map<string, Element> => new Map(elements.map((each) => [each.id, each]));
  // A deployment view shows one environment of the model.
  if (kind === "deployment") {
    const environment = model.environments.get(scope);
    // The scope of a deployment view is an environment.
    if (environment === undefined) {
      return reader.fail("scope", `names no deployment of the model: ${scope}`);
    }
    return {
      title: `Deployment diagram for ${environment.name}`,
      members: environment.elements,
      relationships: [...model.relationships, ...environment.relationships],
      deployment: true,
    };
  }
  // A component view shows the components of one container among the containers and systems around it.
  if (kind === "component") {
    // The scope of a component view is a container.
    if (named?.type !== "container") {
      return reader.fail("scope", `names no container of the model: ${scope}`);
    }
    const inner = all.filter((each) => (each.type === "container" && each.parent === named.parent) || (each.type === "component" && each.parent === scope));
    return { title: `Component diagram for ${named.name}`, members: members([...around, ...inner]), relationships: model.relationships, deployment: false };
  }
  // The scope of a context or container view is a software system.
  if (named?.type !== "system") {
    return reader.fail("scope", `names no software system of the model: ${scope}`);
  }
  // A context view shows the system among the people and systems around it.
  if (kind === "context") {
    return { title: `System Context diagram for ${named.name}`, members: members(around), relationships: model.relationships, deployment: false };
  }
  const inner = all.filter((each) => each.type === "container" && each.parent === scope);
  return { title: `Container diagram for ${named.name}`, members: members([...around, ...inner]), relationships: model.relationships, deployment: false };
}

// Parse reads the text of a view file and places it on the model.
export function parse(text: string, model: Model, file: string): View {
  const reader = new Reader(file);
  const top = reader.known(reader.document(text), ["exclude", "place", "routes", "scope", "title", "type"], "");
  const kind = reader.text(top, "type", "");
  // A view is one of the kinds C4 draws.
  if (!kinds.includes(kind)) {
    reader.fail("type", `is none of ${kinds.join(", ")}`);
  }
  const shown = scene(reader, model, kind as Kind, reader.text(top, "scope", ""));
  const spots = new Map(
    reader.entries(top, "place", "").map(([id, fields]): [string, Spot] => {
      const where = `place.${id}`;
      reader.known(fields, ["at", "size"], where);
      const element = shown.members.get(id);
      // A view places only what its kind shows around its scope.
      if (element === undefined) {
        return reader.fail(where, `is no part of this ${kind} view`);
      }
      const size = reader.pair(fields["size"], `${where}.size`);
      // Something placed takes room.
      if (size[0] < 1 || size[1] < 1) {
        reader.fail(`${where}.size`, "is not at least one cell each way");
      }
      return [id, { element, at: reader.pair(fields["at"], `${where}.at`), size }];
    }),
  );
  // The parent of a placed element is the nearest element out from it that the view places too.
  const parentOf = (id: string): string | undefined => {
    let parent = shown.members.get(id)?.parent;
    // Parents the view leaves out are passed over.
    while (parent !== undefined && !spots.has(parent)) {
      parent = shown.members.get(parent)?.parent;
    }
    return parent;
  };
  const bounds = new Map<string, Bounds & { depth: number }>();
  // Locate turns a spot, relative to its parent in cells, into bounds from the top left of the view in pixels.
  const locate = (id: string): Bounds & { depth: number } => {
    const known = bounds.get(id);
    // A spot located once keeps its bounds.
    if (known !== undefined) {
      return known;
    }
    const spot = spots.get(id);
    const parent = parentOf(id);
    const [col, row] = spot?.at ?? [0, 0];
    const [cols, rows] = spot?.size ?? [0, 0];
    const outer = parent === undefined ? undefined : locate(parent);
    const where = `place.${id}`;
    // An element on its own stands anywhere right of and below the top left corner.
    if (outer === undefined && (col < 0 || row < 0)) {
      reader.fail(`${where}.at`, "is left of or above the view");
    }
    // An element inside a parent keeps a cell clear on each side and two at the top, where the label stands.
    if (outer !== undefined && (col < 1 || row < 2 || (col + cols + 1) * cell > outer.width || (row + rows + 1) * cell > outer.height)) {
      reader.fail(where, `does not fit inside ${parent ?? ""}, keep one cell clear on each side and two at the top`);
    }
    const located = {
      x: (outer?.x ?? 0) + col * cell,
      y: (outer?.y ?? 0) + row * cell,
      width: cols * cell,
      height: rows * cell,
      depth: outer === undefined ? 0 : outer.depth + 1,
    };
    bounds.set(id, located);
    return located;
  };
  const ids = [...spots.keys()];
  const placed = [...spots.values()]
    .map(({ element }): Placed => {
      const id = element.id;
      const parent = parentOf(id);
      return {
        ...locate(id),
        element,
        ...(parent === undefined ? {} : { parent }),
        holds: ids.some((other) => parentOf(other) === id),
      };
    })
    .sort((a, b) => a.depth - b.depth);
  // Every box is tall enough to show its whole card.
  for (const each of placed.filter((one) => !one.holds)) {
    const { element } = each;
    const height = needs({ icon: element.kind, name: element.name, detail: detail(element), description: element.description }, each.width, measures.icon);
    // A box short of its text would hide some of it.
    if (height > each.height) {
      reader.fail(`place.${element.id}.size`, `is short of the ${String(Math.ceil(height / cell))} rows its text takes`);
    }
  }
  // Elements side by side in one parent keep apart.
  for (const [index, a] of placed.entries()) {
    const other = placed.slice(index + 1).find((b) => b.parent === a.parent && overlaps(a, b));
    // Two elements on one spot would hide each other.
    if (other !== undefined) {
      reader.fail(`place.${other.element.id}`, `overlaps place.${a.element.id}`);
    }
  }
  const named = (item: unknown, where: string, keys: readonly string[]): Fields & { from: string; to: string } => {
    const fields = reader.known(reader.mapping(item, where), ["from", "to", ...keys], where);
    return { ...fields, from: reader.text(fields, "from", where), to: reader.text(fields, "to", where) };
  };
  const excluded = reader.items(top, "exclude", "").map((item, index): Exclusion => {
    const where = `exclude[${String(index)}]`;
    const { from, to } = named(item, where, []);
    // A view leaves out only relationships the model has.
    if (!shown.relationships.some((each) => each.from === from && each.to === to)) {
      reader.fail(where, `names no relationship of the model from ${from} to ${to}`);
    }
    return { from, to };
  });
  const within = (inner: string, outer: string): boolean => {
    let parent = parentOf(inner);
    // Each step goes one parent out until the view's top.
    while (parent !== undefined) {
      // A parent on the way holds the inner element.
      if (parent === outer) {
        return true;
      }
      parent = parentOf(parent);
    }
    return false;
  };
  // Stand finds what the view shows for an element: the element itself, its instance in a deployment, or else the
  // nearest of its parents the view shows.
  const stand = (id: string): string | undefined => {
    // An element of the deployment itself stands for itself.
    if (spots.has(id) && spots.get(id)?.element.of === undefined) {
      return id;
    }
    // Each step goes one parent out through the static model.
    for (let at: string | undefined = id; at !== undefined; at = model.elements.get(at)?.parent) {
      const found: string | undefined = shown.deployment ? [...spots.values()].find((spot) => spot.element.of === at)?.element.id : spots.has(at) ? at : undefined;
      // The first one the view shows stands for the element.
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  };
  const lines = new Map<string, { from: string; to: string; tags: Tag[]; descriptions: string[]; technologies: string[] }>();
  // Every relationship of the model shows between whatever stands for its ends, one line for each pair.
  for (const each of shown.relationships) {
    const from = stand(each.from);
    const to = stand(each.to);
    // A relationship draws only where the view keeps it and its ends stand apart.
    if (
      from === undefined ||
      to === undefined ||
      from === to ||
      within(from, to) ||
      within(to, from) ||
      excluded.some((left) => left.from === each.from && left.to === each.to)
    ) {
      continue;
    }
    const key = `${from}>${to}`;
    const line = lines.get(key) ?? { from, to, tags: [], descriptions: [], technologies: [] };
    lines.set(key, line);
    // Each description and technology shows once on the line.
    if (!line.descriptions.includes(each.description)) {
      line.descriptions.push(each.description);
    }
    // Each tag of a relationship marks the line it shares.
    for (const tag of each.tags ?? []) {
      // A tag marks the line once.
      if (!line.tags.includes(tag)) {
        line.tags.push(tag);
      }
    }
    // A technology shows where the relationship names one.
    if (each.technology !== undefined && !line.technologies.includes(each.technology)) {
      line.technologies.push(each.technology);
    }
  }
  const shapes = new Map(
    reader.items(top, "routes", "").map((item, index): [string, { points?: Point[]; label?: Point; where: string }] => {
      const where = `routes[${String(index)}]`;
      const fields = named(item, where, ["label", "via"]);
      const line = lines.get(`${fields.from}>${fields.to}`);
      // A route shapes a line the view draws.
      if (line === undefined) {
        return reader.fail(where, `names no line this view draws from ${fields.from} to ${fields.to}`);
      }
      const spot = fields["label"] === undefined ? undefined : reader.pair(fields["label"], `${where}.label`);
      const label = spot === undefined ? undefined : { x: spot[0] * cell, y: spot[1] * cell };
      const via = reader.items(fields, "via", where);
      // A route of a label alone keeps the line the view finds.
      if (via.length === 0) {
        // A route shapes its line, its label or both.
        if (label === undefined) {
          return reader.fail(where, "gives neither via nor label");
        }
        return [`${line.from}>${line.to}`, { label, where }];
      }
      const points = via.map((point, at) => {
        const [col, row] = reader.pair(point, `${where}.via[${String(at)}]`);
        return { x: col * cell, y: row * cell };
      });
      // Each point lines up with the one before it, so every step runs along one axis.
      for (const [at, point] of points.entries()) {
        const before = points[at - 1];
        // Two points apart on both axes would need a slanted step.
        if (before !== undefined && before.x !== point.x && before.y !== point.y) {
          reader.fail(`${where}.via[${String(at)}]`, `does not line up with via[${String(at - 1)}]`);
        }
      }
      const first = points[0] as Point;
      const last = points.at(-1) as Point;
      const start = side(locate(line.from), first);
      const end = side(locate(line.to), last);
      // The first point stands where a line can leave its start straight.
      if (start === undefined) {
        return reader.fail(`${where}.via[0]`, `lines up with no side of ${line.from}`);
      }
      // The last point stands where a line can enter its end straight.
      if (end === undefined) {
        return reader.fail(`${where}.via[${String(points.length - 1)}]`, `lines up with no side of ${line.to}`);
      }
      return [`${line.from}>${line.to}`, { points: [start, ...points, end], ...(label === undefined ? {} : { label }), where }];
    }),
  );
  // What a label keeps clear of: every box, and the band at the top of every panel where its name stands.
  const blocks = placed.map((each) => (each.holds ? { ...each, height: 2 * cell } : each));
  const routes = [...lines.values()].map((line): Route => {
    const shape = shapes.get(`${line.from}>${line.to}`);
    const points = shape?.points ?? straight(locate(line.from), locate(line.to));
    const words = wrap(line.descriptions.join(", "), labelWidth, Number.POSITIVE_INFINITY);
    const technology = line.technologies.length === 0 ? [] : wrap(`[${line.technologies.join(", ")}]`, labelWidth, Number.POSITIVE_INFINITY, caption);
    const width = Math.ceil(Math.max(...words.map((each) => measure(each, body)), ...technology.map((each) => measure(each, caption)))) + 8;
    const height = (words.length + technology.length) * cell;
    const middle = shape?.label ?? centre(points);
    const label = { x: middle.x - width / 2, y: middle.y - height / 2, width, height, lines: words, technology };
    const room = { x: label.x - clearance, y: label.y - clearance, width: label.width + 2 * clearance, height: label.height + 2 * clearance };
    const covered = blocks.find((each) => overlaps(each, room));
    // A label keeps clear of every box and every panel's name so all stay readable.
    if (covered !== undefined) {
      reader.fail(shape?.where ?? `the line from ${line.from} to ${line.to}`, `has its label on place.${covered.element.id}, give it a spot with a route's label`);
    }
    return { from: line.from, to: line.to, tags: line.tags.toSorted(), points, label };
  });
  const corners = [
    ...placed.map((each) => ({ x: each.x + each.width, y: each.y + each.height })),
    ...routes.flatMap((each) => [...each.points, { x: each.label.x + each.label.width, y: each.label.y + each.label.height }]),
  ];
  return {
    kind: kind as Kind,
    title: reader.maybe(top, "title", "") ?? shown.title,
    ...(kind === "deployment" ? { environment: reader.text(top, "scope", "") } : { scope: reader.text(top, "scope", "") }),
    excluded,
    placed,
    routes,
    width: Math.max(0, ...corners.map((each) => each.x)),
    height: Math.max(0, ...corners.map((each) => each.y)),
  };
}

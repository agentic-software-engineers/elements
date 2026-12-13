import type { Point } from "../../components/connector/elbow.ts";
import type { Bounds } from "../../components/node/panel.ts";
import type { Element, Kind, Model, Relationship } from "./model.ts";
import { Reader, type Fields } from "./reader.ts";

// One cell of the grid every view is placed on, in pixels.
export const cell = 16;

// A placed element stands at its bounds in pixels from the top left of the view, inside the nearest of its
// parents the view places too. One that holds others draws as a panel, any other as a box.
export interface Placed extends Bounds {
  readonly element: Element;
  readonly parent?: string;
  readonly depth: number;
  readonly holds: boolean;
}

// A route is a relationship with the points its line runs through.
export interface Route {
  readonly relationship: Relationship;
  readonly points: readonly Point[];
}

// A view is one picture of the model: its title, the kinds it shows in the model's order, what it places, and the
// lines between them.
export interface View {
  readonly title: string;
  readonly kinds: readonly Kind[];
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

// Parse reads the text of a view file and places it on the model.
export function parse(text: string, model: Model, file: string): View {
  const reader = new Reader(file);
  const top = reader.document(text);
  const title = reader.text(top, "title", "");
  const spots = new Map(
    reader.entries(top, "place", "").map(([id, fields]): [string, Spot] => {
      const where = `place.${id}`;
      const element = model.elements.get(id);
      // A view places only what the model lists.
      if (element === undefined) {
        return reader.fail(where, "names no element of the model");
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
    let parent = model.elements.get(id)?.parent;
    // Parents the view leaves out are passed over.
    while (parent !== undefined && !spots.has(parent)) {
      parent = model.elements.get(parent)?.parent;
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
  // Elements side by side in one parent keep apart.
  for (const [index, a] of placed.entries()) {
    const other = placed.slice(index + 1).find((b) => b.parent === a.parent && overlaps(a, b));
    // Two elements on one spot would hide each other.
    if (other !== undefined) {
      reader.fail(`place.${other.element.id}`, `overlaps place.${a.element.id}`);
    }
  }
  const named = (item: unknown, where: string): Fields & { from: string; to: string } => {
    const fields = reader.mapping(item, where);
    return { ...fields, from: reader.text(fields, "from", where), to: reader.text(fields, "to", where) };
  };
  const excluded = reader.items(top, "exclude", "").map((item, index) => {
    const where = `exclude[${String(index)}]`;
    const { from, to } = named(item, where);
    // A view leaves out only relationships the model has.
    if (!model.relationships.some((each) => each.from === from && each.to === to)) {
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
  const shown = model.relationships.filter(
    (each) =>
      spots.has(each.from) && spots.has(each.to) && !excluded.some((left) => left.from === each.from && left.to === each.to),
  );
  // A line runs between elements apart from one another, never into the panel holding its end.
  for (const each of shown) {
    // One end inside the other leaves no gap to draw a line across.
    if (within(each.from, each.to) || within(each.to, each.from)) {
      reader.fail(`place.${each.from}`, `holds or sits in ${each.to}, exclude the relationship between them from the view`);
    }
  }
  const vias = new Map(
    reader.items(top, "routes", "").map((item, index): [Relationship, Point[]] => {
      const where = `routes[${String(index)}]`;
      const fields = named(item, where);
      const relationship = shown.find((each) => each.from === fields.from && each.to === fields.to);
      // A route shapes a line the view draws.
      if (relationship === undefined) {
        return reader.fail(where, `names no relationship this view draws from ${fields.from} to ${fields.to}`);
      }
      const via = reader.items(fields, "via", where);
      // A route runs through at least one point of its own.
      if (via.length === 0) {
        return reader.fail(`${where}.via`, "is missing");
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
      const a = locate(relationship.from);
      const b = locate(relationship.to);
      const first = points[0] as Point;
      const last = points.at(-1) as Point;
      const start = side(a, first);
      const end = side(b, last);
      // The first point stands where a line can leave its start straight.
      if (start === undefined) {
        return reader.fail(`${where}.via[0]`, `lines up with no side of ${relationship.from}`);
      }
      // The last point stands where a line can enter its end straight.
      if (end === undefined) {
        return reader.fail(`${where}.via[${String(points.length - 1)}]`, `lines up with no side of ${relationship.to}`);
      }
      return [relationship, [start, ...points, end]];
    }),
  );
  const routes = shown.map((relationship) => ({
    relationship,
    points: vias.get(relationship) ?? straight(locate(relationship.from), locate(relationship.to)),
  }));
  const corners = [...placed.map((each) => ({ x: each.x + each.width, y: each.y + each.height })), ...routes.flatMap((each) => each.points)];
  return {
    title,
    kinds: model.kinds.filter((kind) => placed.some((each) => each.element.kind === kind)),
    placed,
    routes,
    width: Math.max(0, ...corners.map((each) => each.x)),
    height: Math.max(0, ...corners.map((each) => each.y)),
  };
}

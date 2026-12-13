import { neutral } from "../../theme/neutral.ts";
import { colors } from "../../theme/tokens.ts";
import { Reader } from "./reader.ts";

// A kind groups elements that look alike, as a host, a container or a component, under one color of the theme.
export interface Kind {
  readonly id: string;
  readonly name: string;
  readonly color: string;
}

// An element is one thing of the system, inside the element it names as its parent.
export interface Element {
  readonly id: string;
  readonly kind: Kind;
  readonly name: string;
  readonly parent?: string;
  readonly technology?: string;
  readonly description?: string;
}

// A line is what a relationship carries: traffic flows from one element to another, control steers one from
// another.
export type Line = "traffic" | "control";

// A relationship joins two elements by a line.
export interface Relationship {
  readonly from: string;
  readonly to: string;
  readonly line: Line;
}

// A model is everything there is to draw, which each view picks from.
export interface Model {
  readonly kinds: readonly Kind[];
  readonly elements: ReadonlyMap<string, Element>;
  readonly relationships: readonly Relationship[];
}

// The theme colors a kind may take, by name.
const palette: Readonly<Record<string, string>> = { ...colors, ...neutral };

// The lines a relationship may carry.
const lines: readonly string[] = ["control", "traffic"] satisfies Line[];

// Parse reads the text of a model.yaml into its model.
export function parse(text: string, file = "model.yaml"): Model {
  const reader = new Reader(file);
  const top = reader.document(text);
  const kinds = reader.entries(top, "kinds", "").map(([id, fields]): Kind => {
    const where = `kinds.${id}`;
    const color = reader.text(fields, "color", where);
    // A color comes from the theme so every drawing keeps the brand.
    if (!(color in palette)) {
      reader.fail(`${where}.color`, `names no theme color, pick one of ${Object.keys(palette).sort().join(", ")}`);
    }
    return { id, name: reader.maybe(fields, "name", where) ?? id, color: palette[color] ?? color };
  });
  const elements = new Map(
    reader.entries(top, "elements", "").map(([id, fields]): [string, Element] => {
      const where = `elements.${id}`;
      const kind = reader.text(fields, "kind", where);
      const found = kinds.find((each) => each.id === kind);
      // An element takes the look of a kind the model lists.
      if (found === undefined) {
        return reader.fail(`${where}.kind`, `names no kind of the model: ${kind}`);
      }
      const parent = reader.maybe(fields, "in", where);
      const technology = reader.maybe(fields, "technology", where);
      const description = reader.maybe(fields, "description", where);
      return [
        id,
        {
          id,
          kind: found,
          name: reader.text(fields, "name", where),
          ...(parent === undefined ? {} : { parent }),
          ...(technology === undefined ? {} : { technology }),
          ...(description === undefined ? {} : { description }),
        },
      ];
    }),
  );
  // Every parent is an element, and following the parents leads out of the model.
  for (const element of elements.values()) {
    const seen = new Set([element.id]);
    let parent = element.parent;
    // Each step goes one parent out until the element stands on its own.
    while (parent !== undefined) {
      const next = elements.get(parent);
      // Every parent named is one the model lists.
      if (next === undefined) {
        return reader.fail(`elements.${element.id}.in`, `names no element of the model: ${parent}`);
      }
      // An element met twice closes a circle.
      if (seen.has(parent)) {
        return reader.fail(`elements.${element.id}.in`, "leads in a circle");
      }
      seen.add(parent);
      parent = next.parent;
    }
  }
  const relationships = reader.items(top, "relationships", "").map((item, index): Relationship => {
    const where = `relationships[${String(index)}]`;
    const fields = reader.mapping(item, where);
    const ends = ["from", "to"].map((end) => {
      const id = reader.text(fields, end, where);
      // A relationship joins elements the model lists.
      if (!elements.has(id)) {
        reader.fail(`${where}.${end}`, `names no element of the model: ${id}`);
      }
      return id;
    });
    const line = reader.text(fields, "line", where);
    // A line is one the legend knows.
    if (!lines.includes(line)) {
      reader.fail(`${where}.line`, `is neither ${lines.join(" nor ")}`);
    }
    return { from: ends[0] ?? "", to: ends[1] ?? "", line: line as Line };
  });
  return { kinds, elements, relationships };
}

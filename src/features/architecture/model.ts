import { kinds } from "../../theme/style.ts";
import { Reader, type Fields } from "./reader.ts";

// The types of element the C4 model knows: people and software systems, the containers a system runs and the
// components a container holds, and for deployments the nodes things run on and the infrastructure beside them.
export type Type = "person" | "system" | "container" | "component" | "node" | "infrastructure";

// The tags a relationship may carry: traffic for the data it moves, control for the commands it gives.
export const tags = ["control", "traffic"] as const;
export type Tag = (typeof tags)[number];

// An element is one thing of the model, inside the element it names as its parent. An element of a deployment that
// runs a container or a system names it as the element it is an instance of. Its kind says what it is at run time,
// one of the kinds of the ASE style, and picks its icon. A container or a component written in Go names the package
// it stands for, relative to its module, where one star stands for one path segment and two stars for any number.
export interface Element {
  readonly id: string;
  readonly type: Type;
  readonly name: string;
  readonly description: string;
  readonly technology?: string;
  readonly kind: string;
  readonly external?: boolean;
  readonly parent?: string;
  readonly of?: string;
  readonly package?: string;
}

// A relationship is a one-way line from one element to another, with what it does and how.
export interface Relationship {
  readonly from: string;
  readonly to: string;
  readonly description: string;
  readonly technology?: string;
  readonly tags?: readonly Tag[];
}

// An environment is one deployment: its nodes, infrastructure and instances by id, and the relationships among
// them.
export interface Environment {
  readonly id: string;
  readonly name: string;
  readonly elements: ReadonlyMap<string, Element>;
  readonly relationships: readonly Relationship[];
}

// A model is the static structure, its relationships, and the environments it runs in, which every view picks
// from.
export interface Model {
  readonly elements: ReadonlyMap<string, Element>;
  readonly relationships: readonly Relationship[];
  readonly environments: ReadonlyMap<string, Environment>;
}

// The fields every element shares.
interface Common {
  name: string;
  description: string;
  technology?: string;
  kind: string;
}

// Parse reads the text of a model.yaml into its model.
export function parse(text: string, file = "model.yaml"): Model {
  const reader = new Reader(file);
  const top = reader.known(reader.document(text), ["deployments", "people", "relationships", "systems"], "");
  const shared = ["description", "kind", "name"];
  const elements = new Map<string, Element>();
  // Add keeps an element under an id of its own in the static model.
  const add = (element: Element, where: string): void => {
    // Every view names an element by its id alone.
    if (elements.has(element.id)) {
      reader.fail(where, `repeats the id ${element.id}`);
    }
    elements.set(element.id, element);
  };
  const listed = [...kinds.keys()].toSorted().join(", ");
  // Common reads the fields every element shares, with a technology where its type asks for one, and its kind or the
  // kind its type falls back on.
  const common = (fields: Fields, where: string, technology: boolean, fallback?: string): Common => {
    const kind = fallback === undefined ? reader.text(fields, "kind", where) : (reader.maybe(fields, "kind", where) ?? fallback);
    // A kind is one the style draws.
    if (!kinds.has(kind)) {
      reader.fail(`${where}.kind`, `names a kind beyond ${listed}: ${kind}`);
    }
    const base = { name: reader.text(fields, "name", where), description: reader.text(fields, "description", where), kind };
    return technology ? { ...base, technology: reader.text(fields, "technology", where) } : base;
  };
  // Code reads the Go package an element names, where it names one.
  const code = (fields: Fields, where: string): { package?: string } => {
    const found = reader.maybe(fields, "package", where);
    return found === undefined ? {} : { package: found };
  };
  // Each person reads with what they do.
  for (const [id, fields] of reader.entries(top, "people", "")) {
    reader.known(fields, shared, `people.${id}`);
    add({ id, type: "person", ...common(fields, `people.${id}`, false, "person") }, `people.${id}`);
  }
  // Each software system reads with its containers and their components.
  for (const [id, fields] of reader.entries(top, "systems", "")) {
    const where = `systems.${id}`;
    reader.known(fields, [...shared, "containers", "external"], where);
    const external = fields["external"];
    // An external system says so with true or false.
    if (external !== undefined && typeof external !== "boolean") {
      reader.fail(`${where}.external`, "is neither true nor false");
    }
    // An internal system falls back on the system kind, and an external one says what it is.
    add({ id, type: "system", ...common(fields, where, false, external === true ? undefined : "system"), ...(external === true ? { external } : {}) }, where);
    // Each container reads with its technology and its components.
    for (const [container, inner] of reader.entries(fields, "containers", where)) {
      const at = `${where}.containers.${container}`;
      reader.known(inner, [...shared, "components", "package", "technology"], at);
      add({ id: container, type: "container", ...common(inner, at, true), ...code(inner, at), parent: id }, at);
      // Each component reads with its technology.
      for (const [component, part] of reader.entries(inner, "components", at)) {
        const spot = `${at}.components.${component}`;
        reader.known(part, [...shared, "package", "technology"], spot);
        add({ id: component, type: "component", ...common(part, spot, true), ...code(part, spot), parent: container }, spot);
      }
    }
  }
  // Process finds the container an element runs in, itself for a container.
  const process = (id: string): string | undefined => {
    const found = elements.get(id);
    return found?.type === "container" ? id : found?.type === "component" ? found.parent : undefined;
  };
  // Lines reads a list of relationships whose ends the lookup knows.
  const lines = (fields: Fields, where: string, known: (id: string) => boolean): Relationship[] =>
    reader.items(fields, "relationships", where).map((item, index) => {
      const at = `${where === "" ? "" : `${where}.`}relationships[${String(index)}]`;
      const line = reader.known(reader.mapping(item, at), ["description", "from", "tags", "technology", "to"], at);
      const from = reader.text(line, "from", at);
      const to = reader.text(line, "to", at);
      // A relationship joins elements the model lists.
      for (const [end, id] of [
        ["from", from],
        ["to", to],
      ] as const) {
        // Each end is an element the lookup knows.
        if (!known(id)) {
          reader.fail(`${at}.${end}`, `names no element of the model: ${id}`);
        }
      }
      const description = reader.text(line, "description", at);
      const technology = reader.maybe(line, "technology", at);
      const across = process(from) !== undefined && process(to) !== undefined && process(from) !== process(to);
      // A line between containers names its protocol, since it crosses from one process to another.
      if (across && technology === undefined) {
        reader.fail(`${at}.technology`, "is missing, a line between containers names its protocol");
      }
      const marks = reader.items(line, "tags", at).map((tag, spot) => {
        // Each tag is one the drawing knows.
        if (!tags.some((known) => known === tag)) {
          reader.fail(`${at}.tags[${String(spot)}]`, `names a tag beyond ${tags.join(" and ")}: ${String(tag)}`);
        }
        return tag as Tag;
      });
      // A line moves data or gives commands, one of the two.
      if (marks.length > 1) {
        reader.fail(`${at}.tags`, `holds more than one of ${tags.join(" and ")}`);
      }
      return {
        from,
        to,
        description,
        ...(technology === undefined ? {} : { technology }),
        ...(marks.length === 0 ? {} : { tags: marks }),
      };
    });
  const relationships = lines(top, "", (id) => elements.has(id));
  const environments = new Map(
    reader.entries(top, "deployments", "").map(([id, fields]): [string, Environment] => {
      const where = `deployments.${id}`;
      reader.known(fields, ["name", "nodes", "relationships"], where);
      const placed = new Map<string, Element>();
      // Keep holds an element of the deployment under an id the deployment holds once.
      const keep = (found: Element, at: string): void => {
        // Every view of the deployment names an element by its id alone.
        if (placed.has(found.id)) {
          reader.fail(at, `repeats the id ${found.id} in this deployment`);
        }
        placed.set(found.id, found);
      };
      // Node reads a deployment node with its instances, its infrastructure and the nodes inside it.
      const node = (key: string, inner: Fields, at: string, parent?: string): void => {
        reader.known(inner, [...shared, "infrastructure", "instances", "nodes", "technology"], at);
        keep({ id: key, type: "node", ...common(inner, at, true), ...(parent === undefined ? {} : { parent }) }, at);
        // Each instance runs a container or a system of the model.
        for (const [index, item] of reader.items(inner, "instances", at).entries()) {
          const spot = `${at}.instances[${String(index)}]`;
          const of = typeof item === "string" ? elements.get(item) : undefined;
          // An instance names a container or a software system.
          if (of === undefined || (of.type !== "container" && of.type !== "system")) {
            return reader.fail(spot, `names no container or software system of the model: ${String(item)}`);
          }
          keep({ ...of, parent: key, of: of.id }, spot);
        }
        // Each infrastructure node reads with its technology.
        for (const [part, fields] of reader.entries(inner, "infrastructure", at)) {
          const spot = `${at}.infrastructure.${part}`;
          reader.known(fields, [...shared, "technology"], spot);
          keep({ id: part, type: "infrastructure", ...common(fields, spot, true), parent: key }, spot);
        }
        // Each node inside reads the same way.
        for (const [child, fields] of reader.entries(inner, "nodes", at)) {
          node(child, fields, `${at}.nodes.${child}`, key);
        }
      };
      const name = reader.text(fields, "name", where);
      // Each top node of the deployment reads with everything inside it.
      for (const [key, inner] of reader.entries(fields, "nodes", where)) {
        node(key, inner, `${where}.nodes.${key}`);
      }
      return [id, { id, name, elements: placed, relationships: lines(fields, where, (key) => placed.has(key)) }];
    }),
  );
  return { elements, relationships, environments };
}

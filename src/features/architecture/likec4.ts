import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import type { LayoutedView } from "likec4";
import type { Point } from "../../components/connector/elbow.ts";
import { body, caption } from "../../components/text/text.ts";
import { file as fontPath, license, name as familyName, stack, type Family } from "../../theme/families.ts";
import { fontFile, fontLicense } from "../../theme/fonts.ts";
import { measures, palette, type Mode, type Palette } from "../../theme/style.ts";
import { parse as model, type Element, type Model, type Relationship, type Tag } from "./model.ts";
import { parse as view, type Route, type View } from "./view.ts";

// A named view is one view file read on the model, under the name of its file.
export interface Named {
  readonly name: string;
  readonly view: View;
}

// A file is one output of the export, by its path in the out folder.
export interface File {
  readonly path: string;
  readonly text: string;
}

// LikeC4 names an element, a kind or a view by a word of letters, digits, hyphens and underscores, starting with a
// letter or an underscore and ending without a hyphen.
const word = /^[A-Za-z_][\w-]*$/;

// Identifier checks that an id of the model reads as a LikeC4 name.
function identifier(id: string, where: string): string {
  // A name LikeC4 reads stands as it is.
  if (word.test(id) && !id.endsWith("-")) {
    return id;
  }
  throw new Error(`${where}: ${id} is no LikeC4 name, use letters, digits, hyphens and underscores`);
}

// Quote writes a text as a LikeC4 string.
function quote(text: string): string {
  return `'${text.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
}

// The colors the export names, each the colors of an element and of a relationship in one mode.
interface Colors {
  readonly elements: { readonly fill: string; readonly stroke: string; readonly hiContrast: string; readonly loContrast: string };
  readonly relationships: { readonly line: string; readonly label: string; readonly labelBg: string };
}

// Themes gives the colors of each role of the drawing in a mode: boxes on the surface, external systems with a
// muted border, the scope in the accent, boundaries in the muted shade, and lines by what they carry.
export function themes(mode: Mode): Record<string, Colors> {
  const colors: Palette = palette(mode);
  const text = { hiContrast: colors.ink, loContrast: colors.muted };
  const line = (stroke: string) => ({ line: stroke, label: colors.ink, labelBg: colors.canvas });
  const element = (fill: string, stroke: string) => ({ fill, stroke, ...text });
  return {
    "ase-box": { elements: element(colors.surface, colors.line), relationships: line(colors.muted) },
    "ase-external": { elements: element(colors.surface, colors.muted), relationships: line(colors.muted) },
    "ase-scope": { elements: element(colors.accentFill, colors.accentStroke), relationships: line(colors.muted) },
    "ase-boundary": { elements: element(colors.muted, colors.line), relationships: line(colors.muted) },
    "ase-traffic": { elements: element(colors.surface, colors.line), relationships: line(colors.accentStroke) },
    "ase-plain": { elements: element(colors.surface, colors.line), relationships: line(colors.muted) },
  };
}

// The C4 name of each kind of element the export declares.
const notations = {
  person: "Person",
  system: "Software System",
  external: "External Software System",
  container: "Container",
  component: "Component",
  environment: "Deployment Environment",
  node: "Deployment Node",
  infrastructure: "Infrastructure Node",
} as const;

// Specification declares the colors of a mode and the kinds of element and relationship the model uses.
function specification(mode: Mode): string {
  const lines = ["ase-plain", "ase-traffic"];
  // Each color stands for its line where it colors lines, and for its fill where it colors elements.
  const named = Object.entries(themes(mode)).map(([name, colors]) => `  color ${name} ${lines.includes(name) ? colors.relationships.line : colors.elements.fill}`);
  const element = (kind: keyof typeof notations, style: string): string => `  element ${kind} {\n    notation ${quote(notations[kind])}\n    style { ${style} }\n  }`;
  const node = (kind: keyof typeof notations, style: string): string => `  deploymentNode ${kind} {\n    notation ${quote(notations[kind])}\n    style { ${style} }\n  }`;
  return [
    "specification {",
    ...named,
    element("person", "color ase-box; border solid"),
    element("system", "color ase-box; border solid"),
    element("external", "color ase-external; border dashed"),
    element("container", "color ase-box; border solid"),
    element("component", "color ase-box; border solid"),
    node("environment", "color ase-boundary; border solid"),
    node("node", "color ase-boundary; border solid"),
    node("infrastructure", "color ase-box; border solid"),
    "  relationship traffic {\n    color ase-traffic\n    line solid\n  }",
    "  relationship control {\n    color ase-plain\n    line dashed\n  }",
    "}",
  ].join("\n");
}

// Fields writes what an element says of itself: its description and its technology where it names one.
function fields(element: Element, pad: string): string[] {
  return [`${pad}description ${quote(element.description)}`, ...(element.technology === undefined ? [] : [`${pad}technology ${quote(element.technology)}`])];
}

// Arrow writes the arrow of a relationship, with the kind its tag names.
function arrow(tags: readonly Tag[] | undefined): string {
  const tag = tags?.[0];
  return tag === undefined ? "->" : `-[${tag}]->`;
}

// Line writes one relationship between two names with what it does and how.
function line(from: string, to: string, relationship: Relationship, pad: string): string {
  const technology = relationship.technology === undefined ? "" : ` {\n${pad}  technology ${quote(relationship.technology)}\n${pad}}`;
  return `${pad}${from} ${arrow(relationship.tags)} ${to} ${quote(relationship.description)}${technology}`;
}

// Names finds the dotted name of each element of a set, its own id after those of its parents.
function names(elements: ReadonlyMap<string, Element>, prefix = ""): ReadonlyMap<string, string> {
  const found = new Map<string, string>();
  // Name builds the name of an element from the one of its parent.
  const name = (id: string): string => {
    const known = found.get(id);
    // A name found once stays.
    if (known !== undefined) {
      return known;
    }
    const parent = elements.get(id)?.parent;
    const own = parent === undefined ? `${prefix}${id}` : `${name(parent)}.${id}`;
    found.set(id, own);
    return own;
  };
  // Every element gets its name.
  for (const id of elements.keys()) {
    name(id);
  }
  return found;
}

// Statics writes the elements of the static model, each inside its parent, and the relationships among them.
function statics(built: Model, fqn: ReadonlyMap<string, string>): string {
  const all = [...built.elements.values()];
  // Write writes one element and the elements inside it.
  const write = (element: Element, depth: number): string => {
    const pad = "  ".repeat(depth);
    const kind = element.type === "system" && element.external === true ? "external" : element.type;
    const inner = all.filter((each) => each.parent === element.id).map((each) => write(each, depth + 1));
    const id = identifier(element.id, `model.yaml: ${element.id}`);
    return [`${pad}${id} = ${kind} ${quote(element.name)} {`, ...fields(element, `${pad}  `), ...inner, `${pad}}`].join("\n");
  };
  return [
    "model {",
    ...all.filter((each) => each.parent === undefined).map((each) => write(each, 1)),
    ...built.relationships.map((each) => line(fqn.get(each.from) ?? each.from, fqn.get(each.to) ?? each.to, each, "  ")),
    "}",
  ].join("\n");
}

// Deployments writes each environment with its nodes, their infrastructure and the instances they run, and the
// relationships the environment adds.
function deployments(built: Model, fqn: ReadonlyMap<string, string>): string {
  const blocks = [...built.environments.values()].map((environment) => {
    const env = identifier(environment.id, `model.yaml: deployments.${environment.id}`);
    const all = [...environment.elements.values()];
    const placed = names(environment.elements, `${env}.`);
    // Write writes one node, its infrastructure and its instances, and the nodes inside it.
    const write = (element: Element, depth: number): string => {
      const pad = "  ".repeat(depth);
      const id = identifier(element.id, `model.yaml: deployments.${env}.${element.id}`);
      // An instance names the container or system it runs.
      if (element.of !== undefined) {
        return `${pad}${id} = instanceOf ${fqn.get(element.of) ?? element.of}`;
      }
      const inner = all.filter((each) => each.parent === element.id).map((each) => write(each, depth + 1));
      return [`${pad}${id} = ${element.type} ${quote(element.name)} {`, ...fields(element, `${pad}  `), ...inner, `${pad}}`].join("\n");
    };
    return [
      `  ${env} = environment ${quote(environment.name)} {`,
      ...all.filter((each) => each.parent === undefined).map((each) => write(each, 2)),
      "  }",
      ...environment.relationships.map((each) => line(placed.get(each.from) ?? each.from, placed.get(each.to) ?? each.to, each, "  ")),
    ].join("\n");
  });
  return blocks.length === 0 ? "" : ["deployment {", ...blocks, "}"].join("\n");
}

// Look gives the color and the dash of a line the way the drawing picks them, with traffic first where a line carries
// both.
function look(tags: readonly Tag[]): { readonly color: string; readonly line: string } {
  return tags.includes("traffic") ? { color: "ase-traffic", line: "solid" } : { color: "ase-plain", line: tags.includes("control") ? "dashed" : "solid" };
}

// Percent writes a share as the whole percent LikeC4 reads.
function percent(share: number): string {
  return `${String(Math.round(share * 100))}%`;
}

// Views writes each view: what it includes, the label and look of each of its lines, what it leaves out, and the
// colors of its boundaries, each a shade deeper as it nests and the scope in the accent, as the drawing shades them.
function views(built: Model, shown: readonly Named[], fqn: ReadonlyMap<string, string>, mode: Mode): string {
  const colors = palette(mode);
  const blocks = shown.map(({ name, view: each }) => {
    const id = identifier(name, `views/${name}`);
    const environment = each.environment;
    const placed = environment === undefined ? fqn : names(built.environments.get(environment)?.elements ?? new Map<string, Element>(), `${environment}.`);
    const ref = (key: string): string => placed.get(key) ?? key;
    const head = environment === undefined ? `  view ${id} of ${ref(each.scope ?? "")} {` : `  deployment view ${id} {`;
    // A view without places shows what LikeC4 finds around its scope and lays it out itself.
    if (each.placed.length === 0) {
      return [head, `    title ${quote(each.title)}`, environment === undefined ? "    include *" : `    include ${environment}.**`, "  }"].join("\n");
    }
    const routes = each.routes.map((route: Route) => {
      const { color, line: dash } = look(route.tags);
      const technology = route.label.technology.join("\n").replace(/^\[(.*)\]$/su, "$1");
      return [
        `    include ${ref(route.from)} -> ${ref(route.to)} with {`,
        `      title ${quote(route.label.lines.join("\n"))}`,
        ...(technology === "" ? [] : [`      technology ${quote(technology)}`]),
        `      color ${color}`,
        `      line ${dash}`,
        "    }",
      ].join("\n");
    });
    const left = each.excluded.map((exclusion) => `    exclude ${fqn.get(exclusion.from) ?? exclusion.from} -> ${fqn.get(exclusion.to) ?? exclusion.to}`);
    const panels = each.placed
      .filter((one) => one.holds)
      .map((one) => {
        const scoped = one.element.id === each.scope || (one.element.type === "system" && one.element.external !== true);
        const share = scoped ? colors.accentOpacity : measures.depth.base + measures.depth.step * one.depth;
        return `    style ${ref(one.element.id)} {\n      color ${scoped ? "ase-scope" : "ase-boundary"}\n      opacity ${percent(share)}\n    }`;
      });
    return [
      head,
      `    title ${quote(each.title)}`,
      `    include ${each.placed.map((one) => ref(one.element.id)).join(", ")}`,
      ...routes,
      ...left,
      "    style * {\n      size sm\n      textSize xs\n    }",
      ...panels,
      "  }",
    ].join("\n");
  });
  return ["views {", ...blocks, "}"].join("\n");
}

// Source writes the LikeC4 source of a model and its views in a mode: the specification with the colors of the mode,
// the model, its deployments and the views.
export function source(built: Model, shown: readonly Named[], mode: Mode): string {
  const fqn = names(built.elements);
  return [specification(mode), statics(built, fqn), deployments(built, fqn), views(built, shown, fqn, mode)].filter((each) => each !== "").join("\n\n") + "\n";
}

// The stylesheet and the folder of fonts the export writes beside the project file.
const sheet = "likec4.css";
const fonts = "fonts";

// FontName gives the name a family's font file takes in the fonts folder.
function fontName(family: Family): string {
  return basename(fontPath(family));
}

// Config writes the LikeC4 project file: its name, the colors of a mode for every name the specification declares,
// element and relationship parts apart, and the stylesheet that sets the text as the drawing does, which both modes
// share from the folder above.
export function config(name: string, mode: Mode): string {
  const project = {
    name,
    styles: { theme: { colors: themes(mode) }, defaults: { relationship: { color: "ase-plain", line: "solid" } }, customCss: [`../${sheet}`] },
  };
  return `${JSON.stringify(project, null, 2)}\n`;
}

// Stylesheet sets every text in the fonts of the style, and each line's label as the drawing sets it: on a solid
// ground, its lines of text in the body type and its technology in the caption type, one line apart, centred and
// broken where the drawing breaks them, so a label takes exactly the room the view file gives it.
export function stylesheet(): string {
  const face = (family: Family): string => `@font-face {\n  font-family: '${familyName(family)}';\n  src: url('${fonts}/${fontName(family)}');\n  font-weight: 100 900;\n}`;
  const line = 16;
  return `${[
    face("sans"),
    face("mono"),
    `:root {\n  --likec4-app-font: ${stack("sans")};\n  --fonts-likec4-relation: ${stack("sans")};\n}`,
    ".likec4-edge-label-container {\n  --xy-edge-label-background-color: var(--likec4-palette-relation-label-bg);\n}",
    ".likec4-edge-label-container > :first-child {\n  max-width: none;\n}",
    ".likec4-edge-label {\n  gap: 0;\n  padding: 0 4px;\n}",
    `.likec4-edge-label__text {\n  font-size: ${String(body.size)}px;\n  font-weight: ${String(body.weight)};\n  line-height: ${String(line)}px;\n  white-space: pre;\n  text-align: center;\n  -webkit-line-clamp: none;\n  padding: 0;\n}`,
    `.likec4-edge-label__technology {\n  font-family: ${stack("mono")};\n  font-size: ${String(caption.size)}px;\n  font-weight: ${String(caption.weight)};\n  line-height: ${String(line)}px;\n  white-space: pre;\n  max-width: none;\n}`,
  ].join("\n\n")}\n`;
}

// Curve turns a route's points into the points of LikeC4's curve: the start, then for each step two control points
// and its end, all on the straight step.
function curve(first: Point, points: readonly Point[]): [[number, number], ...[number, number][]] {
  const out: [[number, number], ...[number, number][]] = [[first.x, first.y]];
  // Each step adds a third of the way, two thirds of the way and its end.
  for (const [index, point] of points.entries()) {
    const from = points[index - 1] ?? first;
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    out.push([from.x + dx / 3, from.y + dy / 3], [from.x + (2 * dx) / 3, from.y + (2 * dy) / 3], [point.x, point.y]);
  }
  return out;
}

// Snapshot turns LikeC4's layout of a view into the manual layout the view file gives: each node at its place, each
// line along its route, each label at its spot, and the view at its size.
export function snapshot(laid: LayoutedView, shown: View, ref: (id: string) => string, file: string): LayoutedView {
  const at = new Map(shown.placed.map((each) => [ref(each.element.id), each]));
  const routes = new Map(shown.routes.map((each) => [`${ref(each.from)}>${ref(each.to)}`, each]));
  const nodes = laid.nodes.map((node) => {
    const spot = at.get(node.id);
    // LikeC4 shows exactly what the view places.
    if (spot === undefined) {
      throw new Error(`${file}: LikeC4 shows ${node.id}, which the view leaves unplaced`);
    }
    const dx = spot.x - node.x;
    const dy = spot.y - node.y;
    return { ...node, x: spot.x, y: spot.y, width: spot.width, height: spot.height, labelBBox: { ...node.labelBBox, x: node.labelBBox.x + dx, y: node.labelBBox.y + dy } };
  });
  // Each line keeps the name LikeC4 gives it from its two ends, which reads the same in any folder while the line
  // stands for every relationship between them. A view that expands a line into its relationships names each part
  // after its relationship, and that name follows the path of the model file.
  const edges = laid.edges.map((edge) => {
    const route = routes.get(`${edge.source}>${edge.target}`);
    // LikeC4 draws exactly the lines the view draws.
    if (route === undefined) {
      throw new Error(`${file}: LikeC4 draws a line from ${edge.source} to ${edge.target}, which the view leaves out`);
    }
    routes.delete(`${edge.source}>${edge.target}`);
    const [first, ...after] = route.points;
    // A route runs from its start through every point after it.
    if (first === undefined) {
      throw new Error(`${file}: the line from ${route.from} to ${route.to} has no points`);
    }
    const { x, y, width, height } = route.label;
    // LikeC4 names each relation after the absolute path of its file and fills them in from the model when it reads the
    // layout, so the snapshot leaves them out and reads the same on every machine.
    return { ...edge, relations: [], points: curve(first, after), controlPoints: null, labelBBox: { x, y, width, height } };
  });
  const missing = [...routes.values()][0];
  // Every line of the view has its line in LikeC4.
  if (missing !== undefined) {
    throw new Error(`${file}: LikeC4 draws no line from ${missing.from} to ${missing.to}`);
  }
  return { ...laid, _layout: "manual", drifts: null, nodes, edges, bounds: { x: 0, y: 0, width: shown.width, height: shown.height } };
}

// Project names the LikeC4 project for the first software system of the model that is not external.
function project(built: Model): string {
  const first = [...built.elements.values()].find((each) => each.type === "system" && each.external !== true);
  return first?.id ?? "architecture";
}

// Load brings in LikeC4, which only this export uses, and says how to add it where it is missing.
async function load(): Promise<typeof import("likec4")> {
  // LikeC4 is an optional peer of the package.
  try {
    return await import("likec4");
  } catch (error) {
    throw new Error("elements likec4 lays views out with LikeC4, add it with npm install likec4", { cause: error });
  }
}

// Export writes an architecture folder as one LikeC4 project for each mode in an out folder, beside the stylesheet and
// the fonts they share: each project holds the source, the project file, and for each view with places the manual
// layout LikeC4 reads, so the view file stays the one place a view is laid out. It returns the files it wrote.
export async function likec4(folder: string, out: string): Promise<string[]> {
  const built = model(await readFile(join(folder, "model.yaml"), "utf8"));
  const files = (await readdir(join(folder, "views"))).filter((file) => [".yaml", ".yml"].includes(extname(file))).sort();
  const shown = await Promise.all(
    files.map(async (file): Promise<Named> => ({ name: basename(file, extname(file)), view: view(await readFile(join(folder, "views", file), "utf8"), built, `views/${file}`) })),
  );
  await mkdir(join(out, fonts), { recursive: true });
  const written: string[] = [join(out, sheet)];
  await writeFile(join(out, sheet), stylesheet());
  // The fonts go along with their licenses, so every viewer sets the labels in the type they were measured in.
  for (const family of ["sans", "mono"] as const) {
    for (const [path, data] of [
      [join(out, fonts, fontName(family)), fontFile(family)],
      [join(out, fonts, basename(license(family))), fontLicense(family)],
    ] as const) {
      // A license both fonts share goes once.
      if (!written.includes(path)) {
        await writeFile(path, data);
        written.push(path);
      }
    }
  }
  // Each mode gets its own project, since LikeC4 takes one color for each name.
  for (const mode of ["light", "dark"] as const) {
    written.push(...(await modeFolder(built, shown, join(out, mode), mode)));
  }
  return written;
}

// ModeFolder writes the LikeC4 project of one mode: the project file and the source, which LikeC4 reads, then the layout
// of each view with places. It returns the files it wrote.
async function modeFolder(built: Model, shown: readonly Named[], out: string, mode: Mode): Promise<string[]> {
  const layouts = join(out, ".likec4");
  await mkdir(layouts, { recursive: true });
  // Layouts of an earlier export go, so LikeC4 lays every view out afresh.
  for (const file of (await readdir(layouts)).filter((each) => each.endsWith(".likec4.snap"))) {
    await rm(join(layouts, file));
  }
  const written: File[] = [
    { path: join(out, "likec4.config.json"), text: config(project(built), mode) },
    { path: join(out, "model.c4"), text: source(built, shown, mode) },
  ];
  // The project file and the source go first, since LikeC4 reads them.
  for (const file of written) {
    await writeFile(file.path, file.text);
  }
  const { LikeC4 } = await load();
  const workspace = await LikeC4.fromWorkspace(out, { logger: false, printErrors: false, throwIfInvalid: true }).catch((error: unknown) => {
    throw new Error(`LikeC4 reads ${out} as invalid`, { cause: error });
  });
  const diagrams = [...(await workspace.layoutedModel()).views()].map((each) => each.$layouted);
  const fqn = names(built.elements);
  // Each view with places gets the layout its file gives.
  for (const { name: called, view: each } of shown.filter((one) => one.view.placed.length > 0)) {
    const laid = diagrams.find((diagram) => diagram.id === called);
    // LikeC4 lays out every view the source names.
    if (laid === undefined) {
      throw new Error(`views/${called}: LikeC4 lays out no view of this name`);
    }
    const placed = each.environment === undefined ? fqn : names(built.environments.get(each.environment)?.elements ?? new Map<string, Element>(), `${each.environment}.`);
    const file = { path: join(layouts, `${called}.likec4.snap`), text: `${JSON.stringify(snapshot(laid, each, (id) => placed.get(id) ?? id, `views/${called}`), null, 2)}\n` };
    await writeFile(file.path, file.text);
    written.push(file);
  }
  await workspace.dispose();
  return written.map((file) => file.path);
}

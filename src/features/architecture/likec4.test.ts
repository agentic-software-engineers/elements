import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LikeC4 } from "likec4";
import { expect, onTestFinished, test } from "vitest";
import { fixture } from "../../testing/fixture.ts";
import { likec4, source, stylesheet } from "./likec4.ts";
import { parse as model } from "./model.ts";
import { parse as view } from "./view.ts";

const folder = fileURLToPath(new URL("testdata/model/", import.meta.url));

// Read reads the model of the test folder and one of its views.
async function read(name: string): Promise<{ built: ReturnType<typeof model>; shown: ReturnType<typeof view> }> {
  const built = model(await readFile(join(folder, "model.yaml"), "utf8"));
  return { built, shown: view(await readFile(join(folder, "views", `${name}.yaml`), "utf8"), built, `views/${name}.yaml`) };
}

// The source holds the specification in the colors of the mode, the model, the deployment and every view.
test("the source writes the model and its views as LikeC4", async () => {
  const { built, shown } = await read("container");
  const { shown: deployment } = await read("deployment");

  const found = source(built, [{ name: "container", view: shown }, { name: "deployment", view: deployment }], "light");

  await expect(found).toMatchFileSnapshot(fileURLToPath(new URL("testdata/likec4/model.c4", import.meta.url)));
});

// The source writes the title a view file names in place of the one its kind and scope give.
test("the source writes the title a view file names", async () => {
  const built = model(await readFile(join(folder, "model.yaml"), "utf8"));
  const text = `title: ${fixture.name}\n${await readFile(join(folder, "views", "container.yaml"), "utf8")}`;
  const shown = view(text, built, "views/container.yaml");

  const found = source(built, [{ name: "container", view: shown }], "light");

  expect(found).toContain(`    title '${fixture.name}'\n`);
});

// The stylesheet sets the labels in the type the drawing measured them in, and loads the fonts it ships.
test("the stylesheet sets the labels as the drawing does", async () => {
  await expect(stylesheet()).toMatchFileSnapshot(fileURLToPath(new URL("testdata/likec4/likec4.css", import.meta.url)));
});

// An id LikeC4 cannot read as a name, here one starting with a digit, stops the export with the element it belongs to.
test("an id beyond LikeC4's names stops the export", () => {
  const id = `1${fixture.name}`;
  const built = model(`people:\n  ${id}: {name: ${fixture.name}, description: ${fixture.name}}\n`);

  expect(() => source(built, [], "light")).toThrow(`model.yaml: ${id}: ${id} is no LikeC4 name`);
});

// OutFolder makes an out folder the test removes when it finishes.
async function outFolder(): Promise<string> {
  const out = await mkdtemp(join(tmpdir(), "likec4-"));
  onTestFinished(() => rm(out, { recursive: true }));
  return out;
}

// Sorted orders the places of a view the same way for both sides of a comparison.
function sorted<T extends { readonly x: number; readonly y: number }>(items: readonly T[]): T[] {
  return items.toSorted((a, b) => a.x - b.x || a.y - b.y);
}

// The export writes the stylesheet and the fonts with their license once, and for each mode the project file, the
// source, and one layout for each view with places.
test("the export writes a project for each mode beside the stylesheet and fonts they share", async () => {
  const out = await outFolder();

  const files = await likec4(folder, out);

  expect(files.map((file) => file.slice(out.length + 1))).toStrictEqual([
    "likec4.css",
    "fonts/Geist-Variable.ttf",
    "fonts/OFL.txt",
    "fonts/GeistMono-Variable.ttf",
    "light/likec4.config.json",
    "light/model.c4",
    "light/.likec4/container.likec4.snap",
    "light/.likec4/deployment.likec4.snap",
    "dark/likec4.config.json",
    "dark/model.c4",
    "dark/.likec4/container.likec4.snap",
    "dark/.likec4/deployment.likec4.snap",
  ]);
}, 120_000);

// The export writes the same layouts in every folder, so a layout drawn on one machine matches the one drawn on another.
test("the export writes the same layouts in any folder", async () => {
  const [one, two] = [await outFolder(), await outFolder()];
  const layout = (out: string, name: string): Promise<string> => readFile(join(out, "dark", ".likec4", `${name}.likec4.snap`), "utf8");

  await likec4(folder, one);
  await likec4(folder, two);

  // Each placed view has its layout in both folders.
  for (const name of ["container", "deployment"]) {
    expect(await layout(two, name)).toBe(await layout(one, name));
  }
}, 240_000);

// LikeC4 reads each exported view with the shared stylesheet and the layout its file gives: every place and every
// line's end where the file puts them, with nothing drifting from the model. LikeC4 lays out the views itself first,
// which takes a few seconds.
test.for(["container", "deployment"])("LikeC4 lays out the %s view as its file does", { timeout: 120_000 }, async (name) => {
  const out = await outFolder();
  await likec4(folder, out);
  const { shown } = await read(name);
  const own = (id: string): string => id.split(".").at(-1) ?? id;
  const byEnds = (a: { from: string; to: string }, b: { from: string; to: string }): number => `${a.from}>${a.to}`.localeCompare(`${b.from}>${b.to}`);

  const workspace = await LikeC4.fromWorkspace(join(out, "dark"), { logger: false, printErrors: false, throwIfInvalid: true });
  onTestFinished(() => workspace.dispose());
  const laid = await workspace.layoutedModel();
  const found = laid.view(name).$layouted;

  expect(laid.$styles.customCssContent).toBe(stylesheet());
  expect(found._layout).toBe("manual");
  expect(found.drifts ?? null).toBeNull();
  expect(found.edges.every((edge) => edge.relations.length > 0)).toBe(true);
  expect(sorted(found.nodes.map(({ x, y, width, height }) => ({ x, y, width, height })))).toStrictEqual(sorted(shown.placed.map(({ x, y, width, height }) => ({ x, y, width, height }))));
  expect(found.edges.map((edge) => ({ from: own(edge.source), to: own(edge.target), end: edge.points.at(-1) })).toSorted(byEnds)).toStrictEqual(
    shown.routes.map((route) => ({ from: route.from, to: route.to, end: [route.points.at(-1)?.x, route.points.at(-1)?.y] })).toSorted(byEnds),
  );
});

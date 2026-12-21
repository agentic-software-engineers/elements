import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LikeC4 } from "likec4";
import { expect, onTestFinished, test } from "vitest";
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

// The stylesheet sets the labels in the type the drawing measured them in, and loads the fonts it ships.
test("the stylesheet sets the labels as the drawing does", async () => {
  await expect(stylesheet()).toMatchFileSnapshot(fileURLToPath(new URL("testdata/likec4/likec4.css", import.meta.url)));
});

// An id LikeC4 cannot read as a name stops the export with the element it belongs to.
test("an id beyond LikeC4's names stops the export", () => {
  const built = model("people:\n  9lives: {name: cat, description: has lives to spare}\n");

  expect(() => source(built, [], "light")).toThrow("model.yaml: 9lives: 9lives is no LikeC4 name");
});

// LikeC4 reads the export as valid and lays out each view at the places and along the routes its file gives, with
// nothing drifting from the model. LikeC4 lays out the views itself first, which takes a few seconds.
test("the export lays each view out as its file does", async () => {
  const out = await mkdtemp(join(tmpdir(), "likec4-"));
  onTestFinished(() => rm(out, { recursive: true }));

  const files = await likec4(folder, out, "dark");

  expect(files.map((file) => file.slice(out.length + 1))).toStrictEqual([
    "likec4.config.json",
    "likec4.css",
    "model.c4",
    "fonts/Geist-Variable.ttf",
    "fonts/OFL.txt",
    "fonts/GeistMono-Variable.ttf",
    ".likec4/container.likec4.snap",
    ".likec4/deployment.likec4.snap",
  ]);
  const workspace = await LikeC4.fromWorkspace(out, { logger: false, printErrors: false, throwIfInvalid: true });
  onTestFinished(() => workspace.dispose());
  const laid = await workspace.layoutedModel();
  // Each view stands exactly where its file places it.
  for (const name of ["container", "deployment"]) {
    const { shown } = await read(name);
    const found = laid.view(name).$layouted;
    expect(found._layout).toBe("manual");
    expect(found.drifts ?? null).toBeNull();
    expect(found.nodes.map(({ x, y, width, height }) => ({ x, y, width, height })).toSorted((a, b) => a.x - b.x || a.y - b.y)).toStrictEqual(
      shown.placed.map(({ x, y, width, height }) => ({ x, y, width, height })).toSorted((a, b) => a.x - b.x || a.y - b.y),
    );
    const own = (id: string): string => id.split(".").at(-1) ?? id;
    expect(found.edges.map((edge) => ({ from: own(edge.source), to: own(edge.target), end: edge.points.at(-1) })).toSorted((a, b) => `${a.from}>${a.to}`.localeCompare(`${b.from}>${b.to}`))).toStrictEqual(
      shown.routes
        .map((route) => ({ from: route.from, to: route.to, end: [route.points.at(-1)?.x, route.points.at(-1)?.y] }))
        .toSorted((a, b) => `${a.from}>${a.to}`.localeCompare(`${b.from}>${b.to}`)),
    );
  }
}, 60_000);

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import { source } from "./icons.ts";
import { tailwind, theme } from "./themes.ts";

const root = new URL("../../../", import.meta.url);
const asis = { serializers: [(value: string) => value] };

// The icons module holds one component for every icon of the artwork copy.
test("the icons module follows the icon set", async (t) => {
  t.assert.fileSnapshot(await source(new URL("artwork/icons/line/", root)), fileURLToPath(new URL("src/app/icons.ts", root)), asis);
});

// The theme files follow the style of the artwork copy.
test("the theme files follow the style", (t) => {
  t.assert.fileSnapshot(theme(), fileURLToPath(new URL("themes/ase.css", root)), asis);
  t.assert.fileSnapshot(tailwind(), fileURLToPath(new URL("themes/tailwind.css", root)), asis);
});

// Icons writes one icon to a fresh folder and reads it back as a module.
async function icons(t: test.TestContext, svg: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "icons-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await writeFile(join(folder, "shape.svg"), svg);
  return source(pathToFileURL(`${folder}/`));
}

const open = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">`;

// An icon becomes one export of its shapes.
test("an icon becomes one component", async (t) => {
  const found = await icons(t, `${open}\n  <circle cx="8" cy="8" r="3"/>\n  <path d="M2 2 L14 14"/>\n</svg>\n`);

  assert.match(found, /^export const Shape = \/\* @__PURE__ \*\/ icon\("shape", \[\["circle", \{ cx: "8", cy: "8", r: "3" \}\], \["path", \{ d: "M2 2 L14 14" \}\]\]\);\nexport \{ Shape as ShapeIcon \};$/m);
});

// An icon whose root leaves the set's form is turned away.
test("an icon with another root is turned away", async (t) => {
  await assert.rejects(icons(t, `${open.replace('stroke-width="1.5"', 'stroke-width="2"')}<path d="M2 2"/></svg>`), {
    message: "shape.svg: the root or the content leaves the set's form",
  });
});

// A shape of another tag is turned away.
test("an icon with another shape is turned away", async (t) => {
  await assert.rejects(icons(t, `${open}<polyline d="M2 2"/></svg>`), { message: "shape.svg: <polyline> is no shape of the set" });
});

// A shape that sets what the root holds is turned away.
test("an icon whose shape sets a stroke is turned away", async (t) => {
  await assert.rejects(icons(t, `${open}<path d="M2 2" stroke="red"/></svg>`), { message: "shape.svg: <path> sets stroke, which the root holds" });
});

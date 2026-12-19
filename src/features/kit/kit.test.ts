import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, onTestFinished, test } from "vitest";
import { source } from "./icons.ts";
import { tailwind, theme } from "./themes.ts";

const root = new URL("../../../", import.meta.url);

// The icons module holds one component for every icon of the artwork copy.
test("the icons module follows the icon set", async () => {
  await expect(await source(new URL("artwork/brand/icons/line/", root))).toMatchFileSnapshot(fileURLToPath(new URL("src/components/react/icons.ts", root)));
});

// The theme files follow the style of the artwork copy.
test("the theme files follow the style", async () => {
  await expect(theme()).toMatchFileSnapshot(fileURLToPath(new URL("themes/ase.css", root)));
  await expect(tailwind()).toMatchFileSnapshot(fileURLToPath(new URL("themes/tailwind.css", root)));
});

// Icons writes one icon to a fresh folder and reads it back as a module.
async function icons(svg: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "icons-"));
  onTestFinished(() => rm(folder, { recursive: true, force: true }));
  await writeFile(join(folder, "shape.svg"), svg);
  return source(pathToFileURL(`${folder}/`));
}

const open = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">`;

// An icon becomes one export of its shapes.
test("an icon becomes one component", async () => {
  const found = await icons(`${open}\n  <circle cx="8" cy="8" r="3"/>\n  <path d="M2 2 L14 14"/>\n</svg>\n`);

  expect(found).toMatch(/^export const Shape = \/\* @__PURE__ \*\/ icon\("shape", \[\["circle", \{ cx: "8", cy: "8", r: "3" \}\], \["path", \{ d: "M2 2 L14 14" \}\]\]\);\nexport \{ Shape as ShapeIcon \};$/m);
});

// An icon whose root leaves the set's form is turned away.
test("an icon with another root is turned away", async () => {
  await expect(icons(`${open.replace('stroke-width="1.5"', 'stroke-width="2"')}<path d="M2 2"/></svg>`)).rejects.toThrow(expect.objectContaining({ message: "shape.svg: the root or the content leaves the set's form" }));
});

// A shape of another tag is turned away.
test("an icon with another shape is turned away", async () => {
  await expect(icons(`${open}<polyline d="M2 2"/></svg>`)).rejects.toThrow(expect.objectContaining({ message: "shape.svg: <polyline> is no shape of the set" }));
});

// A shape that sets what the root holds is turned away.
test("an icon whose shape sets a stroke is turned away", async () => {
  await expect(icons(`${open}<path d="M2 2" stroke="red"/></svg>`)).rejects.toThrow(expect.objectContaining({ message: "shape.svg: <path> sets stroke, which the root holds" }));
});

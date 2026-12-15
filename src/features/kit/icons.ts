import { readdir, readFile } from "node:fs/promises";
import { grid, pascal, stroke } from "../../components/react/icon.ts";

// Every icon of the set opens with this root, so one component draws them all alike.
const root = `xmlns="http://www.w3.org/2000/svg" width="${String(grid)}" height="${String(grid)}" viewBox="0 0 ${String(grid)} ${String(grid)}" fill="none" stroke="currentColor" stroke-width="${String(stroke)}" stroke-linecap="round" stroke-linejoin="round"`;

// The shapes an icon holds and the attributes each may set.
const tags = new Set(["circle", "ellipse", "path", "rect"]);
const keys = new Set(["cx", "cy", "d", "height", "r", "rx", "ry", "width", "x", "y"]);

// Shapes reads the shapes of one icon's SVG, naming the file and the part that leaves the set's form.
function shapes(file: string, svg: string): string[] {
  const match = /^<svg ([^>]*)>\s*((?:<[a-z]+(?: [a-z-]+="[^"]*")*\s*\/>\s*)*)<\/svg>\s*$/.exec(svg);
  // An icon is one root of the set's form around shapes alone.
  if (match?.[1] !== root || match[2] === undefined) {
    throw new Error(`${file}: the root or the content leaves the set's form`);
  }
  return [...match[2].matchAll(/<([a-z]+)((?: [a-z-]+="[^"]*")*)\s*\/>/g)].map(([, tag = "", attributes = ""]) => {
    // Each shape is one of the tags the set draws with.
    if (!tags.has(tag)) {
      throw new Error(`${file}: <${tag}> is no shape of the set`);
    }
    const pairs = [...attributes.matchAll(/ ([a-z-]+)="([^"]*)"/g)].map(([, key = "", value = ""]) => {
      // Each attribute places or sizes the shape, and the root sets the rest.
      if (!keys.has(key)) {
        throw new Error(`${file}: <${tag}> sets ${key}, which the root holds`);
      }
      return `${key}: ${JSON.stringify(value)}`;
    });
    return `["${tag}", { ${pairs.join(", ")} }]`;
  });
}

// Source writes the module of React components for every icon of a folder in name order, each exported by its name and
// by its name with Icon after it, as lucide-react names them, so an icon such as Error or File can stand beside the
// global of its name.
export async function source(folder: URL): Promise<string> {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".svg")).sort();
  const exports = await Promise.all(
    files.map(async (file) => {
      const name = file.slice(0, -".svg".length);
      const drawn = shapes(file, await readFile(new URL(file, folder), "utf8"));
      const component = pascal(name);
      return `export const ${component} = /* @__PURE__ */ icon("${name}", [${drawn.join(", ")}]);\nexport { ${component} as ${component}Icon };`;
    }),
  );
  return [
    "// The ASE line icons as React components, written from the artwork copy by src/features/kit/icons.ts.",
    'import { icon } from "../components/react/icon.ts";',
    "",
    'export type { Icon, IconProps } from "../components/react/icon.ts";',
    "",
    ...exports,
    "",
  ].join("\n");
}

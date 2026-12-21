import { readFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { expect, test } from "vitest";

// Imports lists the modules a source file imports, by the specifiers it writes.
function imports(source: string): string[] {
  return [...source.matchAll(/^(?:import|export)\s[^;]*?from\s+"([^"]+)"/gm)].flatMap((match) => (match[1] === undefined ? [] : [match[1]]));
}

// Reach walks the sources the entry imports, one file after another, and returns every package it meets on the way.
async function reach(entry: URL): Promise<Set<string>> {
  const seen = new Set<string>();
  const packages = new Set<string>();
  const queue = [entry];
  // Each source adds the sources it imports to the walk, and the packages it imports to the result.
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    // A source joins the walk once.
    if (seen.has(next.href)) {
      continue;
    }
    seen.add(next.href);
    // Each import of the source joins the walk or the result.
    for (const specifier of imports(await readFile(next, "utf8"))) {
      // A relative source joins the walk, and a package joins the result.
      if (specifier.startsWith(".") && specifier.endsWith(".ts")) {
        queue.push(new URL(specifier, next));
      } else if (!specifier.startsWith(".")) {
        packages.add(specifier);
      }
    }
  }
  return packages;
}

// The terminal entry runs in a browser, so everything it reaches comes from its own sources and the emulator.
test("the terminal entry reaches only browser modules", async () => {
  const node = new Set([...builtinModules, ...builtinModules.map((name) => `node:${name}`)]);

  const found = [...(await reach(new URL("terminal.ts", import.meta.url)))].sort();

  expect(found.filter((name) => node.has(name))).toStrictEqual([]);
  expect(found).toStrictEqual(["@xterm/headless"]);
});

import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const run = promisify(execFile);
const root = new URL("../../", import.meta.url);

// The optional peers each script entry takes on: React for the components and icons, and radix-ui besides for the
// components built on Radix. The terminal entry runs on the package's own dependencies.
const takes: Record<string, readonly string[]> = {
  "./components": ["react"],
  "./components/accordion": ["radix-ui", "react"],
  "./components/compare-table": ["radix-ui", "react"],
  "./icons": ["react"],
  "./terminal": [],
};

// Hooks resolves every package as usual except the ones the environment names, which read as packages the page left
// out.
const hooks = `
import { registerHooks } from "node:module";
const absent = JSON.parse(process.env.ABSENT);
registerHooks({
  resolve(specifier, context, next) {
    // A package the environment names reads as one the page left out.
    if (absent.some((name) => specifier === name || specifier.startsWith(name + "/"))) {
      throw Object.assign(new Error("Cannot find package '" + specifier + "'"), { code: "ERR_MODULE_NOT_FOUND" });
    }
    return next(specifier, context);
  },
});
`;

// Load imports the source of a script entry in a fresh Node with the peers given absent, and returns what it printed
// on failing, or an empty text on loading.
async function load(source: URL, absent: readonly string[]): Promise<string> {
  const args = ["--import", `data:text/javascript,${encodeURIComponent(hooks)}`, "--input-type=module", "-e", `await import(${JSON.stringify(source.href)});`];
  try {
    await run(process.execPath, args, { env: { ...process.env, ABSENT: JSON.stringify(absent) } });
    return "";
  } catch (failure) {
    return String((failure as { stderr?: unknown }).stderr);
  }
}

// Entries reads the script entries of the package, each with the source its build comes from.
async function entries(): Promise<[string, URL][]> {
  const manifest = JSON.parse(await readFile(new URL("package.json", root), "utf8")) as { exports: Record<string, string | { default: string }> };
  return Object.entries(manifest.exports).flatMap(([name, target]): [string, URL][] =>
    typeof target === "string" ? [] : [[name, new URL(target.default.replace(/^\.\/dist\//, "src/").replace(/\.js$/, ".ts"), root)]],
  );
}

// Every script entry loads with only the optional peers it takes on installed.
test("each entry loads with only its own peers", async () => {
  const peers = ["radix-ui", "react"];
  const found = await entries();

  expect(found.map(([name]) => name).sort()).toStrictEqual(Object.keys(takes).sort());
  // Each entry loads with the peers it leaves out absent.
  for (const [name, source] of found) {
    expect([name, await load(source, peers.filter((peer) => !(takes[name] ?? []).includes(peer)))]).toStrictEqual([name, ""]);
  }
});

// An entry built on Radix asks for radix-ui, so the check above holds each entry to the peers it names.
test("a Radix entry asks for radix-ui", async () => {
  const found = await load(new URL("src/app/accordion.ts", root), ["radix-ui"]);

  expect(found).toContain("Cannot find package 'radix-ui'");
});

// Only the entries whose components hold state mark themselves for the client, so server components render the rest.
test("only the stateful entries run on the client", async () => {
  const found = await entries();

  const marked = await Promise.all(found.map(async ([name, source]) => [name, (await readFile(source, "utf8")).startsWith('"use client";')] as const));

  expect(Object.fromEntries(marked)).toStrictEqual({
    "./components": false,
    "./components/accordion": true,
    "./components/compare-table": true,
    "./icons": false,
    "./terminal": false,
  });
});

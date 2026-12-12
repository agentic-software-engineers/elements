import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { boundaries } from "../../eslint.config.ts";

// A project lays out the files given, each path relative to its root, returns that root,
// and removes it once the test ends.
async function project(t: TestContext, files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "boundaries-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  // Each file lands in its folder, created as needed.
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

// Messages lists the rules the boundaries report for one file of the project.
async function messages(root: string, path: string): Promise<(string | null)[]> {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [{ languageOptions: { parser: tseslint.parser } }, boundaries(root)],
  });
  const [result] = await eslint.lintFiles([path]);
  assert.ok(result);
  return result.messages.map((message) => message.ruleId);
}

// A feature that imports another feature breaks the boundary.
test("a feature importing another feature breaks the boundary", async (t) => {
  const root = await project(t, {
    "src/features/architecture/diagram.ts": "export const diagram = 1;\n",
    "src/features/navigation/tree.ts": 'export { diagram } from "../architecture/diagram.ts";\n',
  });

  const found = await messages(root, "src/features/navigation/tree.ts");

  assert.deepEqual(found, ["import-x/no-restricted-paths"]);
});

// A feature that imports a shared folder keeps the boundary.
test("a feature importing a shared folder keeps the boundary", async (t) => {
  const root = await project(t, {
    "src/features/navigation/tree.ts": 'export { color } from "../../theme/tokens.ts";\n',
    "src/theme/tokens.ts": "export const color = 1;\n",
  });

  const found = await messages(root, "src/features/navigation/tree.ts");

  assert.deepEqual(found, []);
});

// A shared folder that imports a feature breaks the boundary.
test("a shared folder importing a feature breaks the boundary", async (t) => {
  const root = await project(t, {
    "src/features/navigation/tree.ts": "export const tree = 1;\n",
    "src/theme/tokens.ts": 'export { tree } from "../features/navigation/tree.ts";\n',
  });

  const found = await messages(root, "src/theme/tokens.ts");

  assert.deepEqual(found, ["import-x/no-restricted-paths"]);
});

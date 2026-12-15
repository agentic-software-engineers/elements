import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { document } from "../../components/drawing/drawing.ts";
import { views } from "./draw.ts";

const folder = fileURLToPath(new URL("testdata/walk/", import.meta.url));

// The view of a name, failing where the walk draws none of it.
async function view(name: string): Promise<string> {
  const found = (await views(folder)).find((each) => each.name === name);
  assert.ok(found, `no view ${name}`);
  return await document(found.drawing);
}

// A walk draws an overview and one view for each branch of its first question.
test("a walk draws an overview and its branches", async () => {
  const found = (await views(folder)).map((each) => each.name);

  assert.deepEqual(found, ["overview.light", "alpha.light", "beta.light", "gamma.light", "overview.dark", "alpha.dark", "beta.dark", "gamma.dark"]);
});

// The overview shows the first screen with each branch folded.
test("the overview folds every branch", async (t) => {
  const svg = await view("overview.dark");

  t.assert.fileSnapshot(svg, fileURLToPath(new URL("testdata/overview.dark.svg", import.meta.url)), {
    serializers: [(value: string) => value],
  });
});

// A branch view unfolds its branch to every end and keeps the others folded.
test("a branch unfolds to its ends", async (t) => {
  const svg = await view("alpha.dark");

  t.assert.fileSnapshot(svg, fileURLToPath(new URL("testdata/alpha.dark.svg", import.meta.url)), {
    serializers: [(value: string) => value],
  });
});

// A question no screen was kept of shows its place and still leads on.
test("a question without a screen keeps its place", async () => {
  const svg = await view("gamma.dark");

  assert.match(svg, /no screen kept/);
  assert.match(svg, /run four/);
});

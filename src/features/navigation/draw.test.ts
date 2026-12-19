import { fileURLToPath } from "node:url";
import { assert, expect, test } from "vitest";
import { embedded } from "../../components/drawing/embedded.ts";
import { views } from "./draw.ts";

const folder = fileURLToPath(new URL("testdata/walk/", import.meta.url));

// The view of a name, failing where the walk draws none of it.
async function view(name: string): Promise<string> {
  const found = (await views(folder)).find((each) => each.name === name);
  assert.exists(found, `no view ${name}`);
  return await embedded(found.drawing);
}

// A walk draws an overview and one view for each branch of its first question.
test("a walk draws an overview and its branches", async () => {
  const found = (await views(folder)).map((each) => each.name);

  expect(found).toStrictEqual(["overview.light", "alpha.light", "beta.light", "gamma.light", "overview.dark", "alpha.dark", "beta.dark", "gamma.dark"]);
});

// The overview shows the first screen with each branch folded.
test("the overview folds every branch", async () => {
  const svg = await view("overview.dark");

  await expect(svg).toMatchFileSnapshot(fileURLToPath(new URL("testdata/overview.dark.svg", import.meta.url)));
});

// A branch view unfolds its branch to every end and keeps the others folded.
test("a branch unfolds to its ends", async () => {
  const svg = await view("alpha.dark");

  await expect(svg).toMatchFileSnapshot(fileURLToPath(new URL("testdata/alpha.dark.svg", import.meta.url)));
});

// A question no screen was kept of shows its place and still leads on.
test("a question without a screen keeps its place", async () => {
  const svg = await view("gamma.dark");

  expect(svg).toMatch(/no screen kept/);
  expect(svg).toMatch(/run four/);
});

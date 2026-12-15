import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { document } from "../../components/drawing/drawing.ts";
import { pictures } from "./draw.ts";

const folder = fileURLToPath(new URL("testdata/model/", import.meta.url));

// A folder draws one picture for each view, named for its file, each matching its reference.
test("a folder draws each of its views", async (t) => {
  const found = await pictures(folder);

  assert.deepEqual(
    found.map((each) => each.name),
    ["container.light", "container.dark", "deployment.light", "deployment.dark"],
  );
  // Each picture matches the reference of its name.
  for (const each of found) {
    t.assert.fileSnapshot(await document(each.drawing), fileURLToPath(new URL(`testdata/${each.name}.svg`, import.meta.url)), {
      serializers: [(value: string) => value],
    });
  }
});

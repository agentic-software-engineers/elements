import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { document } from "../../components/drawing/drawing.ts";
import { pictures } from "./draw.ts";

const folder = fileURLToPath(new URL("testdata/model/", import.meta.url));

// A folder draws one picture for each view, named for its file.
test("a folder draws each of its views", async (t) => {
  const found = await pictures(folder);

  const [first, ...rest] = found;
  assert.ok(first);
  assert.deepEqual([first.name, rest], ["overview", []]);
  t.assert.fileSnapshot(document(first.drawing), fileURLToPath(new URL("testdata/overview.svg", import.meta.url)), {
    serializers: [(value: string) => value],
  });
});

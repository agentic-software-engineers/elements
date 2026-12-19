import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { embedded } from "../../components/drawing/embedded.ts";
import { pictures } from "./draw.ts";

const folder = fileURLToPath(new URL("testdata/model/", import.meta.url));

// A folder draws one picture for each view, named for its file, each matching its reference.
test("a folder draws each of its views", async () => {
  const found = await pictures(folder);

  expect(found.map((each) => each.name)).toStrictEqual(["container.light", "container.dark", "deployment.light", "deployment.dark"]);
  // Each picture matches the reference of its name.
  for (const each of found) {
    await expect(await embedded(each.drawing)).toMatchFileSnapshot(fileURLToPath(new URL(`testdata/${each.name}.svg`, import.meta.url)));
  }
});

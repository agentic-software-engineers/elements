import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { embedded } from "../../components/drawing/embedded.ts";
import { measure, title } from "../../components/text/text.ts";
import { fixture } from "../../testing/fixture.ts";
import { draw, pictures } from "./draw.ts";
import { parse as model } from "./model.ts";
import { cell, parse as view } from "./view.ts";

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

// A title wider than what the view places widens the picture, so the whole title shows inside it.
test("a long title widens the picture to hold it", async () => {
  const built = model(await readFile(join(folder, "model.yaml"), "utf8"));
  const long = Array.from({ length: 40 }, () => fixture.name).join(" ");
  const shown = view(`title: ${long}\n${await readFile(join(folder, "views", "container.yaml"), "utf8")}`, built, "views/container.yaml");

  const found = draw(shown, "light");

  expect(found.width).toBeGreaterThanOrEqual(4 * cell + measure(long, title));
});

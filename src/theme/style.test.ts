import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { kinds } from "./style.ts";

// Every kind draws with an icon of its own from the copied icon set.
test("every kind has an icon of its own in the icon set", () => {
  const icons = [...kinds.values()].map((each) => each.icon);

  assert.deepEqual(
    [new Set(icons).size, icons.filter((each) => !existsSync(new URL(`../../artwork/icons/line/${each}.svg`, import.meta.url)))],
    [kinds.size, []],
  );
});

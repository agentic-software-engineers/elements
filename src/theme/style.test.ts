import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { kinds } from "./style.ts";

// Every kind draws with an icon of its own from the copied icon set.
test("every kind has an icon of its own in the icon set", () => {
  const icons = [...kinds.values()].map((each) => each.icon);

  expect([new Set(icons).size, icons.filter((each) => !existsSync(new URL(`../../artwork/brand/icons/line/${each}.svg`, import.meta.url)))]).toStrictEqual([kinds.size, []]);
});

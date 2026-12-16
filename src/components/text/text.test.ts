import { expect, test } from "vitest";
import { centered, fit, wrap } from "./text.ts";

// A line that fits its width stays whole, and a longer one ends in an ellipsis within the width.
test("fit cuts a long line with an ellipsis", () => {
  const found = [fit("short", 80), fit("a line too long", 80)];

  expect(found).toStrictEqual(["short", "a line too lo…"]);
});

// Words wrap at the width and keep to the count of lines, the last line marking the text left over.
test("wrap breaks words into lines", () => {
  const found = [wrap("one two three four", 80, 3), wrap("one two three four five", 80, 2)];

  expect(found).toStrictEqual([["one two", "three four"], ["one two", "three four…"]]);
});

// Centered text starts half its length left of the middle.
test("centered text starts left of its middle", () => {
  const found = centered(100, 20, "abcd", "#333333");

  expect(found).toMatch(/^<text x="85.32" y="20" /);
});

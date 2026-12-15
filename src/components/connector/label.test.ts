import assert from "node:assert/strict";
import { test } from "node:test";
import { label } from "./label.ts";

// A label writes its lines and then its technology, one row each, centered in its chip.
test("a label stacks its lines and technology", () => {
  const found = label({ x: 0, y: 0, width: 96, height: 32 }, ["reads"], ["[SQL]"], "#101414", "#f5fafa", "#b4bec9");

  assert.deepEqual(
    [...found.matchAll(/<text x="([\d.]+)" y="(\d+)"[^>]*>([^<]+)</g)].map((match) => `${match[1] ?? ""},${match[2] ?? ""} ${match[3] ?? ""}`),
    ["31.4,8 reads", "31.5,24 [SQL]"],
  );
});

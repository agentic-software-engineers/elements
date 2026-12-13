import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { load, parse } from "./walk.ts";

const folder = fileURLToPath(new URL("testdata/walk/", import.meta.url));

// A walk reads as its paths, each with its steps and its end.
test("a walk reads as its paths", async () => {
  const paths = await load(folder);

  assert.deepEqual(paths[3], {
    steps: [
      { question: "main", answer: "gamma", screen: "0003/00.ansi" },
      { question: "gamma", answer: "four" },
    ],
    end: "run four",
  });
});

// A walk that misses a field names the field.
test("a walk that misses a field names it", () => {
  const text = JSON.stringify({ paths: [{ steps: [{ question: "main" }], end: "back" }] });

  assert.throws(() => parse(text), { message: "walk.json: paths[0].steps[0].answer is missing" });
});

// A path without steps has no place in a tree.
test("a path without steps is turned away", () => {
  const text = JSON.stringify({ paths: [{ steps: [], end: "back" }] });

  assert.throws(() => parse(text), { message: "walk.json: paths[0].steps is empty" });
});

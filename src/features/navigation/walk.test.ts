import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { load, parse } from "./walk.ts";

const folder = fileURLToPath(new URL("testdata/walk/", import.meta.url));

// A walk reads as its terminal's size and its paths, each with its steps and its end.
test("a walk reads as its size and paths", async () => {
  const walk = await load(folder);

  expect(walk.size).toStrictEqual({ cols: 22, rows: 3 });
  expect(walk.paths[3]).toStrictEqual({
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

  expect(() => parse(text)).toThrow(expect.objectContaining({ message: "walk.json: paths[0].steps[0].answer is missing" }));
});

// A path without steps has no place in a tree.
test("a path without steps is turned away", () => {
  const text = JSON.stringify({ paths: [{ steps: [], end: "back" }] });

  expect(() => parse(text)).toThrow(expect.objectContaining({ message: "walk.json: paths[0].steps is empty" }));
});

// A walk that names no size ran in the standard terminal.
test("a walk without a size takes the standard one", () => {
  const text = JSON.stringify({ paths: [{ steps: [{ question: "main", answer: "alpha" }], end: "back" }] });

  expect(parse(text).size).toStrictEqual({ cols: 80, rows: 24 });
});

// A size that reads as no terminal names the form it wants.
test("a walk with an unreadable size is turned away", () => {
  const text = JSON.stringify({ size: "wide", paths: [{ steps: [{ question: "main", answer: "alpha" }], end: "back" }] });

  expect(() => parse(text)).toThrow(expect.objectContaining({ message: 'size "wide", want COLSxROWS' }));
});

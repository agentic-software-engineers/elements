import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { fold, type Question } from "./tree.ts";
import { load } from "./walk.ts";

const folder = fileURLToPath(new URL("testdata/walk/", import.meta.url));

// Tree folds the fixture walk.
async function tree(): Promise<Question> {
  return fold((await load(folder)).paths);
}

// The question an answer leads to, failing where it leads elsewhere.
function next(question: Question, answer: string): Question {
  const to = question.answers.find((edge) => edge.answer === answer)?.to;
  // An answer that ends the path has no question to go on to.
  if (to?.kind !== "question") {
    throw new Error(`${answer} leads to no question`);
  }
  return to;
}

// Paths that share their first answers share the screens they pass.
test("shared answers merge into one branch", async () => {
  const root = await tree();

  const found = root.answers.map((edge) => [edge.answer, edge.to.paths]);

  expect(found).toStrictEqual([
    ["alpha", 2],
    ["beta", 1],
    ["gamma", 1],
  ]);
});

// The last answer of a path leads to where the path ends.
test("ends become leaves", async () => {
  const root = await tree();

  const found = next(root, "alpha").answers.map((edge) => [edge.answer, edge.to]);

  expect(found).toStrictEqual([
    ["one", { kind: "end", end: "run one", paths: 1 }],
    ["two", { kind: "end", end: "run two", paths: 1 }],
  ]);
});

// A question keeps its trail and the screen the first path to reach it kept.
test("a question keeps its trail and screen", async () => {
  const root = await tree();

  const alpha = next(root, "alpha");

  expect([root.screen, alpha.question, alpha.trail, alpha.screen]).toStrictEqual(["0000/00.ansi", "alpha", ["alpha"], "0000/01.ansi"]);
});

// A question no path kept a screen of still leads on.
test("a question without a screen keeps its answers", async () => {
  const root = await tree();

  const gamma = next(root, "gamma");

  expect([gamma.screen, gamma.answers.map((edge) => edge.answer)]).toStrictEqual([undefined, ["four"]]);
});

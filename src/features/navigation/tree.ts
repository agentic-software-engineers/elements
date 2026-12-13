import type { Path } from "./walk.ts";

// A question is a screen of the menu: the question it asks, the answers that led to it, the screen a user saw, the
// answers it takes, and how many paths pass it.
export interface Question {
  readonly kind: "question";
  readonly question: string;
  readonly trail: readonly string[];
  screen: string | undefined;
  readonly answers: Answer[];
  paths: number;
}

// An end is where a path stops: the commands it runs, or back.
export interface End {
  readonly kind: "end";
  readonly end: string;
  paths: number;
}

// An answer leads from a question to the next question or to an end.
export interface Answer {
  readonly answer: string;
  readonly to: Question | End;
}

// Fold merges the paths of a walk into one tree, from the first question every path starts at.
export function fold(paths: readonly Path[]): Question {
  const first = paths[0]?.steps[0];
  // A walk always starts somewhere.
  if (first === undefined) {
    throw new Error("the walk has no paths");
  }
  const root: Question = { kind: "question", question: first.question, trail: [], screen: undefined, answers: [], paths: 0 };
  // Each path runs down the tree, adding the answers and ends it is the first to reach.
  for (const path of paths) {
    let at = root;
    at.paths += 1;
    // Each step answers the question at hand and moves on.
    for (const [index, step] of path.steps.entries()) {
      at.screen ??= step.screen;
      const following = path.steps[index + 1];
      const kind = following === undefined ? "end" : "question";
      let edge = at.answers.find((known) => known.answer === step.answer && known.to.kind === kind);
      // An answer no earlier path gave starts a branch.
      if (edge === undefined) {
        const to: Question | End =
          following === undefined
            ? { kind: "end", end: path.end, paths: 0 }
            : { kind: "question", question: following.question, trail: [...at.trail, step.answer], screen: undefined, answers: [], paths: 0 };
        edge = { answer: step.answer, to };
        at.answers.push(edge);
      }
      edge.to.paths += 1;
      // The walk goes on at the next question, and an end closes the path.
      if (edge.to.kind === "question") {
        at = edge.to;
      }
    }
  }
  return root;
}

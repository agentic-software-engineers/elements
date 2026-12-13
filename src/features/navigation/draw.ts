import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { elbow } from "../../components/connector/elbow.ts";
import { escape, place, type Drawing } from "../../components/drawing/drawing.ts";
import { frame } from "../../components/terminal/frame.ts";
import { read } from "../../components/terminal/screen.ts";
import { neutral } from "../../theme/neutral.ts";
import { colors, font } from "../../theme/tokens.ts";
import { layout, type Box, type Placed } from "./layout.ts";
import { fold, type Question } from "./tree.ts";
import { load } from "./walk.ts";

// A view is one picture of a walk, named for the file it goes to.
export interface View {
  readonly name: string;
  readonly drawing: Drawing;
}

// A shape is a box of the tree that draws itself at its place.
interface Shape extends Box {
  readonly children: readonly Shape[];
  draw(x: number, y: number): string;
}

// Screens draw at half size, a caption sits under each, and text runs in cells of the monospace font.
const scale = 0.5;
const caption = 32;
const glyph = 8;
const size = 13.33;
// The size of a screen where a walk kept none to measure.
const screen = { width: 672, height: 416 } as const;

// Text writes one line in the monospace font, held to its cells so it measures the same in any font.
function text(x: number, y: number, words: string, fill: string, bold = false): string {
  const weight = bold ? ` font-weight="700"` : "";
  return `<text x="${String(x)}" y="${String(y)}" font-family='${font}' font-size="${String(size)}" textLength="${String(words.length * glyph)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central" xml:space="preserve" fill="${fill}"${weight}>${escape(words)}</text>`;
}

// Label is a one-line box of two parts: a name in Foam and a detail after it.
function label(name: string, detail: string, detailFill: string, dashed: boolean): Shape {
  const width = Math.ceil(((name.length + 2 + detail.length) * glyph + 24) / 16) * 16;
  const height = 32;
  return {
    width,
    height,
    anchor: height / 2,
    children: [],
    draw: (x, y) => {
      const outline = dashed
        ? `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="16" fill="none" stroke="${neutral.border}" stroke-dasharray="4 4"/>`
        : `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="6" fill="${neutral.panel}" stroke="${neutral.border}"/>`;
      return [outline, text(x + 12, y + height / 2, name, colors.foam, true), text(x + 12 + (name.length + 2) * glyph, y + height / 2, detail, detailFill)].join("\n");
    },
  };
}

// Fit shortens a line to the cells of a width, an ellipsis closing a line it cuts.
function fit(words: string, width: number): string {
  const cells = Math.floor(width / glyph);
  return words.length <= cells ? words : `${words.slice(0, cells - 1)}…`;
}

// Panel is a screen at half size under the answer that leads to it, or its outline where no screen was kept.
function panel(question: Question, frames: ReadonlyMap<string, Drawing>, children: readonly Shape[]): Shape {
  const kept = question.screen === undefined ? undefined : frames.get(question.screen);
  const width = (kept?.width ?? screen.width) * scale;
  const shown = (kept?.height ?? screen.height) * scale;
  const words = fit(question.trail.at(-1) ?? "", width);
  return {
    width,
    height: shown + caption,
    anchor: shown / 2,
    children,
    draw: (x, y) => {
      // A kept screen shows as the user saw it, and a missing one as its outline.
      const picture =
        kept === undefined
          ? [
              `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(shown)}" rx="4" fill="none" stroke="${neutral.border}" stroke-dasharray="4 4"/>`,
              text(x + 16, y + shown / 2, "no screen kept", neutral.caption),
            ].join("\n")
          : [place(kept, x, y, scale), `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(shown)}" rx="4" fill="none" stroke="${neutral.border}"/>`].join("\n");
      // The first screen stands at the start of the tree, with no answer before it.
      if (words === "") {
        return picture;
      }
      return [picture, text(x, y + shown + caption / 2, words, neutral.caption)].join("\n");
    },
  };
}

// Shape turns a question into the shape of its tree. At the first question, the branch to unfold opens and every
// other folds into a label with its count of paths, and every question after it opens fully.
function shape(question: Question, frames: ReadonlyMap<string, Drawing>, unfold?: string, first = true): Shape {
  const children = question.answers.map((edge) => {
    // An end shows the answer and where the path stops.
    if (edge.to.kind === "end") {
      return label(edge.answer, edge.to.end, colors.signalTeal, false);
    }
    // A branch of the first question folds unless it is the one to unfold.
    if (first && edge.answer !== unfold) {
      return label(edge.answer, `${String(edge.to.paths)} ${edge.to.paths === 1 ? "path" : "paths"}`, neutral.caption, true);
    }
    return shape(edge.to, frames, unfold, false);
  });
  return panel(question, frames, children);
}

// Draw lays out a tree of shapes on the dot grid, connectors first and shapes over them.
function draw(root: Shape, name: string): Drawing {
  const { root: placed, width, height } = layout(root);
  const all = (at: Placed<Shape>): Placed<Shape>[] => [at, ...at.children.flatMap(all)];
  const connectors = all(placed).flatMap((parent) =>
    parent.children.map((child) =>
      elbow(
        { x: parent.x + parent.box.width, y: parent.y + parent.box.anchor },
        { x: child.x, y: child.y + child.box.anchor },
        32,
        neutral.line,
      ),
    ),
  );
  const dots = `elements-dots-${name}`;
  const body = [
    `<defs><pattern id="${dots}" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${neutral.border}"/></pattern></defs>`,
    `<rect width="${String(width)}" height="${String(height)}" fill="${neutral.page}"/>`,
    `<rect width="${String(width)}" height="${String(height)}" fill="url(#${dots})"/>`,
    ...connectors,
    ...all(placed).map((at) => at.box.draw(at.x, at.y)),
  ].join("\n");
  return { width, height, body };
}

// Name turns an answer into a file name, letters and digits joined by dashes.
function name(answer: string): string {
  return answer.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "") || "answer";
}

// Frames draws every screen the tree shows, by the name the walk gave it.
async function frames(folder: string, root: Question): Promise<Map<string, Drawing>> {
  const names: string[] = [];
  // Every question that kept a screen adds it, the questions after it too.
  const collect = (question: Question): void => {
    // A question without a screen draws its outline instead.
    if (question.screen !== undefined) {
      names.push(question.screen);
    }
    // Each answer that leads on to a question collects there.
    for (const edge of question.answers) {
      // An end has no screen of its own.
      if (edge.to.kind === "question") {
        collect(edge.to);
      }
    }
  };
  collect(root);
  const drawn = await Promise.all(names.map(async (file) => [file, frame(await read(await readFile(join(folder, file), "utf8")))] as const));
  return new Map(drawn);
}

// Views draws a walk's folder: an overview with every branch folded, and one view for each branch of the first
// question that leads on to another question.
export async function views(folder: string): Promise<View[]> {
  const root = fold(await load(folder));
  const drawn = await frames(folder, root);
  const branches = root.answers.filter((edge) => edge.to.kind === "question").map((edge) => edge.answer);
  return [
    { name: "overview", drawing: draw(shape(root, drawn), "overview") },
    ...branches.map((answer) => ({ name: name(answer), drawing: draw(shape(root, drawn, answer), name(answer)) })),
  ];
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { elbow } from "../../components/connector/elbow.ts";
import { place, type Drawing } from "../../components/drawing/drawing.ts";
import { frame } from "../../components/terminal/frame.ts";
import { read, type Size } from "../../components/terminal/screen.ts";
import { body, caption, fit, measure, text } from "../../components/text/text.ts";
import { measures, modes, palette, type Mode, type Palette } from "../../theme/style.ts";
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

// Screens draw at the size of every other frame, a line of text sits under each, and a label's name stands out in the
// strong type.
const under = 32;
const strong = { ...body, weight: 600 };
// The size of a screen where a walk kept none to measure.
const screen = { width: 672, height: 416 } as const;

// Label is a one-line box of two parts: a name in the ink and a detail after it.
function label(name: string, detail: string, detailFill: string, dashed: boolean, colors: Palette): Shape {
  const named = measure(name, strong);
  const width = Math.ceil((named + 16 + measure(detail, caption) + 24) / 16) * 16;
  const height = 32;
  return {
    width,
    height,
    anchor: height / 2,
    children: [],
    draw: (x, y) => {
      const outline = dashed
        ? `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="16" fill="none" stroke="${colors.line}" stroke-dasharray="4 4"/>`
        : `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" rx="${String(measures.radius)}" fill="${colors.surface}" stroke="${colors.line}"/>`;
      return [outline, text(x + 12, y + height / 2, name, colors.ink, strong), text(Math.round(x + 12 + named + 16), y + height / 2, detail, detailFill, caption)].join("\n");
    },
  };
}

// Panel is a screen under the answer that leads to it, or its outline where no screen was kept.
function panel(question: Question, frames: ReadonlyMap<string, Drawing>, children: readonly Shape[], colors: Palette): Shape {
  const kept = question.screen === undefined ? undefined : frames.get(question.screen);
  const width = kept?.width ?? screen.width;
  const shown = kept?.height ?? screen.height;
  const words = fit(question.trail.at(-1) ?? "", width);
  return {
    width,
    height: shown + under,
    anchor: shown / 2,
    children,
    draw: (x, y) => {
      // A kept screen shows as the user saw it, and a missing one as its outline.
      const picture =
        kept === undefined
          ? [
              `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(shown)}" rx="${String(measures.radius)}" fill="none" stroke="${colors.line}" stroke-dasharray="4 4"/>`,
              text(x + 16, y + shown / 2, "no screen kept", colors.muted),
            ].join("\n")
          : place(kept, x, y);
      // The first screen stands at the start of the tree, with no answer before it.
      if (words === "") {
        return picture;
      }
      return [picture, text(x, y + shown + under / 2, words, colors.muted, caption)].join("\n");
    },
  };
}

// Shape turns a question into the shape of its tree. At the first question, the branch to unfold opens and every
// other folds into a label with its count of paths, and every question after it opens fully.
function shape(question: Question, frames: ReadonlyMap<string, Drawing>, colors: Palette, unfold?: string, first = true): Shape {
  const children = question.answers.map((edge) => {
    // An end shows the answer and where the path stops.
    if (edge.to.kind === "end") {
      return label(edge.answer, edge.to.end, colors.accentStroke, false, colors);
    }
    // A branch of the first question folds unless it is the one to unfold.
    if (first && edge.answer !== unfold) {
      return label(edge.answer, `${String(edge.to.paths)} ${edge.to.paths === 1 ? "path" : "paths"}`, colors.muted, true, colors);
    }
    return shape(edge.to, frames, colors, unfold, false);
  });
  return panel(question, frames, children, colors);
}

// Draw lays out a tree of shapes on the canvas, connectors first and shapes over them.
function draw(root: Shape, colors: Palette): Drawing {
  const { root: placed, width, height } = layout(root);
  const all = (at: Placed<Shape>): Placed<Shape>[] => [at, ...at.children.flatMap(all)];
  const connectors = all(placed).flatMap((parent) =>
    parent.children.map((child) =>
      elbow(
        { x: parent.x + parent.box.width, y: parent.y + parent.box.anchor },
        { x: child.x, y: child.y + child.box.anchor },
        32,
        colors.muted,
      ),
    ),
  );
  const body = [
    `<rect width="${String(width)}" height="${String(height)}" fill="${colors.canvas}"/>`,
    ...connectors,
    ...all(placed).map((at) => at.box.draw(at.x, at.y)),
  ].join("\n");
  return { width, height, body };
}

// Name turns an answer into a file name, letters and digits joined by dashes.
function name(answer: string): string {
  return answer.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "") || "answer";
}

// Frames draws every screen the tree shows, by the name the walk gave it, in a terminal of the walk's size.
async function frames(folder: string, root: Question, size: Size, mode: Mode): Promise<Map<string, Drawing>> {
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
  const drawn = await Promise.all(names.map(async (file) => [file, frame(await read(await readFile(join(folder, file), "utf8"), size), mode)] as const));
  return new Map(drawn);
}

// Views draws a walk's folder in each mode: an overview with every branch folded, and one view for each branch of the
// first question that leads on to another question.
export async function views(folder: string): Promise<View[]> {
  const walk = await load(folder);
  const root = fold(walk.paths);
  const branches = root.answers.filter((edge) => edge.to.kind === "question").map((edge) => edge.answer);
  const drawn = await Promise.all(
    modes.map(async (mode) => {
      const colors = palette(mode);
      const kept = await frames(folder, root, walk.size, mode);
      return [
        { name: `overview.${mode}`, drawing: draw(shape(root, kept, colors), colors) },
        ...branches.map((answer) => ({ name: `${name(answer)}.${mode}`, drawing: draw(shape(root, kept, colors, answer), colors) })),
      ];
    }),
  );
  return drawn.flat();
}

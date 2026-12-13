import { readFile } from "node:fs/promises";
import { join } from "node:path";

// A step is one answer of a path: the question it answers, the answer as the menu shows it, and the screen a user
// saw before giving it, named relative to the walk's folder.
export interface Step {
  readonly question: string;
  readonly answer: string;
  readonly screen?: string;
}

// A path is one way through the menu, its steps in order and where it ends.
export interface Path {
  readonly steps: readonly Step[];
  readonly end: string;
}

// Field reads a text field of a record, naming the field where it is missing.
function field(record: unknown, name: string, where: string): string {
  const value = typeof record === "object" && record !== null ? (record as Record<string, unknown>)[name] : undefined;
  // A field of another kind reads as missing too.
  if (typeof value !== "string") {
    throw new Error(`walk.json: ${where}.${name} is missing`);
  }
  return value;
}

// List reads a list field of a record, naming the field where it is missing or empty.
function list(record: unknown, name: string, where: string): readonly unknown[] {
  const value = typeof record === "object" && record !== null ? (record as Record<string, unknown>)[name] : undefined;
  // A field of another kind reads as missing too.
  if (!Array.isArray(value)) {
    throw new Error(`walk.json: ${where}.${name} is missing`);
  }
  // An empty list leaves nothing to draw.
  if (value.length === 0) {
    throw new Error(`walk.json: ${where}.${name} is empty`);
  }
  return value;
}

// Parse reads the text of a walk.json into its paths.
export function parse(text: string): Path[] {
  const json: unknown = JSON.parse(text);
  return list(json, "paths", "walk").map((path, p) => ({
    steps: list(path, "steps", `paths[${String(p)}]`).map((step, s) => {
      const where = `paths[${String(p)}].steps[${String(s)}]`;
      const base = { question: field(step, "question", where), answer: field(step, "answer", where) };
      const screen = (step as Record<string, unknown>)["screen"];
      // A step the walk kept a screen of names it.
      return typeof screen === "string" ? { ...base, screen } : base;
    }),
    end: field(path, "end", `paths[${String(p)}]`),
  }));
}

// Load reads the walk.json of a walk's folder.
export async function load(folder: string): Promise<Path[]> {
  return parse(await readFile(join(folder, "walk.json"), "utf8"));
}

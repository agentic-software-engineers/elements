#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Drawing } from "../components/drawing/drawing.ts";
import { embedded } from "../components/drawing/embedded.ts";
import { frame } from "../components/terminal/frame.ts";
import { read, size } from "../components/terminal/screen.ts";
import { pictures } from "../features/architecture/draw.ts";
import { imports } from "../features/architecture/imports.ts";
import { likec4 } from "../features/architecture/likec4.ts";
import { views } from "../features/navigation/draw.ts";

const usage =
  "usage: elements terminal [--mode light|dark] [--size COLSxROWS] <file.ansi>\n       elements navigation <walk-folder> <out-folder>\n       elements architecture <architecture-folder> <out-folder>\n       elements likec4 [--mode light|dark] <architecture-folder> <out-folder>\n       elements imports <architecture-folder> <go-list.json>   (one module's go list -json ./..., go.work unread)\n";

// Write puts each drawing in a file of its name in a folder and lists the files.
async function write(drawings: readonly { name: string; drawing: Drawing }[], folder: string): Promise<string> {
  await mkdir(folder, { recursive: true });
  const files: string[] = [];
  // Each drawing goes to a file of its name.
  for (const { name, drawing } of drawings) {
    const file = join(folder, `${name}.svg`);
    await writeFile(file, await embedded(drawing));
    files.push(`${file}\n`);
  }
  return files.join("");
}

// Main runs one command and returns what it prints, or nothing when the call names none it knows.
async function main(args: string[]): Promise<string | undefined> {
  const { positionals, values } = parseArgs({ args, allowPositionals: true, options: { mode: { type: "string", default: "dark" }, size: { type: "string", default: "80x24" } } });
  const [command, first, second, ...rest] = positionals;
  // The terminal command draws the screen a file keeps, in a terminal of the size it names or the standard one.
  if (command === "terminal" && first !== undefined && second === undefined && (values.mode === "light" || values.mode === "dark")) {
    return await embedded(frame(await read(await readFile(first, "utf8"), size(values.size)), values.mode));
  }
  // The navigation command writes each view of a walk to the out folder and lists the files.
  if (command === "navigation" && first !== undefined && second !== undefined && rest.length === 0) {
    return write(await views(first), second);
  }
  // The architecture command writes each view of a model to the out folder and lists the files.
  if (command === "architecture" && first !== undefined && second !== undefined && rest.length === 0) {
    return write(await pictures(first), second);
  }
  // The likec4 command writes a model and its views to the out folder as a LikeC4 project in the colors of a mode and
  // lists the files.
  if (command === "likec4" && first !== undefined && second !== undefined && rest.length === 0 && (values.mode === "light" || values.mode === "dark")) {
    return (await likec4(first, second, values.mode)).map((file) => `${file}\n`).join("");
  }
  // The imports command checks a model against the output of `go list -json ./...`, passes quietly where they match,
  // and lists each difference and fails where they differ.
  if (command === "imports" && first !== undefined && second !== undefined && rest.length === 0) {
    const problems = await imports(first, second);
    // Each difference prints on a line of its own.
    if (problems.length > 0) {
      process.stderr.write(problems.map((each) => `${each}\n`).join(""));
      process.exitCode = 1;
    }
    return "";
  }
  return undefined;
}

// Run as a program, the command line picks the command.
if (import.meta.main) {
  const output = await main(process.argv.slice(2));
  // A call the program reads prints its result, and any other prints the usage.
  if (output === undefined) {
    process.stderr.write(usage);
    process.exitCode = 2;
  } else {
    process.stdout.write(output);
  }
}

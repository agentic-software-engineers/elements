#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { document } from "../components/drawing/drawing.ts";
import { frame } from "../components/terminal/frame.ts";
import { read } from "../components/terminal/screen.ts";
import { views } from "../features/navigation/draw.ts";

const usage = "usage: elements terminal <file.ansi>\n       elements navigation <walk-folder> <out-folder>\n";

// Main runs one command and returns what it prints, or nothing when the call names none it knows.
async function main(args: string[]): Promise<string | undefined> {
  const { positionals } = parseArgs({ args, allowPositionals: true });
  const [command, first, second, ...rest] = positionals;
  // The terminal command draws the screen a file keeps.
  if (command === "terminal" && first !== undefined && second === undefined) {
    return document(frame(await read(await readFile(first, "utf8"))));
  }
  // The navigation command writes each view of a walk to the out folder and lists the files.
  if (command === "navigation" && first !== undefined && second !== undefined && rest.length === 0) {
    await mkdir(second, { recursive: true });
    const files: string[] = [];
    // Each view goes to a file of its name.
    for (const view of await views(first)) {
      const file = join(second, `${view.name}.svg`);
      await writeFile(file, document(view.drawing));
      files.push(`${file}\n`);
    }
    return files.join("");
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

#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { frame } from "../components/terminal/frame.ts";
import { read } from "../components/terminal/screen.ts";

const usage = "usage: elements terminal <file.ansi>\n";

// Main runs one command and returns what it prints, or nothing when the call names none it knows.
async function main(args: string[]): Promise<string | undefined> {
  const { positionals } = parseArgs({ args, allowPositionals: true });
  const [command, file] = positionals;
  // The terminal command draws the screen a file keeps.
  if (command === "terminal" && file !== undefined && positionals.length === 2) {
    return frame(await read(await readFile(file, "utf8")));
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

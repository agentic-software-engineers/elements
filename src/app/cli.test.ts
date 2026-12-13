import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const cli = fileURLToPath(new URL("cli.ts", import.meta.url));
const testdata = new URL("../components/terminal/testdata/", import.meta.url);

// The terminal command prints a screen's frame.
test("the terminal command prints the frame", async () => {
  const want = await readFile(new URL("styles.svg", testdata), "utf8");

  const { stdout } = await run(process.execPath, [cli, "terminal", fileURLToPath(new URL("styles.ansi", testdata))]);

  assert.equal(stdout, want);
});

// A call without a known command prints the usage and fails.
test("an unknown command prints the usage", async () => {
  const found = run(process.execPath, [cli, "unknown"]);

  await assert.rejects(found, { code: 2, stderr: "usage: elements terminal <file.ansi>\n" });
});

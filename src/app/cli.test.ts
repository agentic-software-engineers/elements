import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, onTestFinished, test } from "vitest";
import { promisify } from "node:util";

const run = promisify(execFile);
const cli = fileURLToPath(new URL("cli.ts", import.meta.url));
const testdata = new URL("../components/terminal/testdata/", import.meta.url);
const walk = new URL("../features/navigation/testdata/", import.meta.url);
const architecture = new URL("../features/architecture/testdata/", import.meta.url);

// The terminal command prints a screen's frame, dark unless it names the light mode.
test("the terminal command prints the frame", async () => {
  const want = await Promise.all(["styles.dark.svg", "styles.light.svg"].map(async (name) => readFile(new URL(name, testdata), "utf8")));
  const file = fileURLToPath(new URL("styles.ansi", testdata));

  const found = await Promise.all([run(process.execPath, [cli, "terminal", "--size", "20x3", file]), run(process.execPath, [cli, "terminal", "--mode", "light", "--size", "20x3", file])]);

  expect(found.map((each) => each.stdout)).toStrictEqual(want);
});

// A call without a known command prints the usage and fails.
test("an unknown command prints the usage", async () => {
  const found = run(process.execPath, [cli, "unknown"]);

  await expect(found).rejects.toMatchObject({
    code: 2,
    stderr: "usage: elements terminal [--mode light|dark] [--size COLSxROWS] <file.ansi>\n       elements navigation <walk-folder> <out-folder>\n       elements architecture <architecture-folder> <out-folder>\n       elements likec4 [--mode light|dark] <architecture-folder> <out-folder>\n       elements imports <architecture-folder> <go-list.json>   (one module's go list -json ./..., go.work unread)\n",
  });
});

// The navigation command writes a picture for each view of a walk and lists them.
test("the navigation command writes every view", async () => {
  const out = await mkdtemp(join(tmpdir(), "navigation-"));
  onTestFinished(() => rm(out, { recursive: true, force: true }));
  const want = await readFile(new URL("overview.dark.svg", walk), "utf8");

  const { stdout } = await run(process.execPath, [cli, "navigation", fileURLToPath(new URL("walk/", walk)), out]);

  const views = ["overview", "alpha", "beta", "gamma"];
  const names = ["light", "dark"].flatMap((mode) => views.map((view) => `${view}.${mode}`));
  expect([(await readdir(out)).sort(), stdout, await readFile(join(out, "overview.dark.svg"), "utf8")]).toStrictEqual([names.map((name) => `${name}.svg`).sort(), names.map((name) => join(out, `${name}.svg`) + "\n").join(""), want]);
});

// The architecture command writes a picture for each view of a model and lists them.
test("the architecture command writes every view", async () => {
  const out = await mkdtemp(join(tmpdir(), "architecture-"));
  onTestFinished(() => rm(out, { recursive: true, force: true }));
  const want = await readFile(new URL("container.dark.svg", architecture), "utf8");

  const { stdout } = await run(process.execPath, [cli, "architecture", fileURLToPath(new URL("model/", architecture)), out]);

  expect([stdout, await readFile(join(out, "container.dark.svg"), "utf8")]).toStrictEqual([["container.light", "container.dark", "deployment.light", "deployment.dark"].map((name) => `${join(out, `${name}.svg`)}\n`).join(""), want]);
});

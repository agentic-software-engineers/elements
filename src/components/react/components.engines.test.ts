import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test } from "vitest";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion.ts";
import { CompareTable } from "./compare-table.ts";

// These tests ask each browser engine for the role its own accessibility tree gives a component's parts, through the
// standard WebDriver command Get Computed Role. Each engine runs once its browser and driver are named in the
// environment, and CI names all three.

// An engine is a browser with the WebDriver server that drives it.
interface Engine {
  readonly name: string;
  readonly driver: string | undefined;
  readonly arguments: (port: number) => string[];
  readonly capabilities: Record<string, unknown>;
}

const engines: readonly Engine[] = [
  {
    name: "chromium",
    driver: process.env["CHROMEDRIVER"],
    arguments: (port) => [`--port=${String(port)}`],
    capabilities: { browserName: "chrome", "goog:chromeOptions": { binary: process.env["CHROMIUM"], args: ["--headless=new", "--no-sandbox"] } },
  },
  {
    name: "firefox",
    driver: process.env["GECKODRIVER"],
    arguments: (port) => ["--port", String(port)],
    capabilities: { browserName: "firefox", "moz:firefoxOptions": { binary: process.env["FIREFOX"], args: ["-headless"] } },
  },
  {
    name: "webkit",
    driver: process.env["WEBKITWEBDRIVER"],
    arguments: (port) => [`--port=${String(port)}`, "--host=127.0.0.1"],
    capabilities: { browserName: "MiniBrowser", "webkitgtk:browserOptions": { binary: process.env["MINIBROWSER"], args: ["--automation"] } },
  },
];

// The WebDriver element reference, keyed by the name the standard gives it.
const element = "element-6066-11e4-a52e-4f735466cecf";

// Free finds a port no other server listens on.
async function free(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        // The address names the port the server listened on.
        if (address !== null && typeof address === "object") resolve(address.port);
        else reject(new Error("the server listens on no port"));
      });
    });
  });
}

// A session drives one browser through its WebDriver server.
class Session {
  readonly #base: string;
  readonly #driver: ChildProcess;

  private constructor(base: string, driver: ChildProcess) {
    this.#base = base;
    this.#driver = driver;
  }

  // Start runs the engine's driver, waits until it is ready, and opens a session in its browser. A driver that opens no
  // session stops again.
  static async start(engine: Engine, driver: string): Promise<Session> {
    const port = await free();
    const child = spawn(driver, engine.arguments(port), { stdio: "inherit" });
    const base = `http://127.0.0.1:${String(port)}`;
    // A driver that opens no session stops again.
    try {
      // The driver answers its status until it is ready, within a deadline.
      for (const deadline = Date.now() + 30_000; ; ) {
        const ready = await fetch(`${base}/status`).then(
          async (response) => ((await response.json()) as { value: { ready: boolean } }).value.ready,
          () => false,
        );
        // A ready driver goes on to open the session.
        if (ready) break;
        // The deadline ends the wait.
        if (Date.now() > deadline) throw new Error(`${engine.name}: the driver is not ready after 30 seconds`);
        await new Promise((done) => setTimeout(done, 200));
      }
      const { sessionId } = await new Session(base, child).#send<{ sessionId: string }>("POST", "/session", { capabilities: { alwaysMatch: engine.capabilities } });
      return new Session(`${base}/session/${sessionId}`, child);
    } catch (error) {
      child.kill();
      throw error;
    }
  }

  async #send<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.#base}${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? null : JSON.stringify(body) });
    const { value } = (await response.json()) as { value: T };
    // The command's error carries the driver's message.
    if (!response.ok) throw new Error(`${method} ${path}: ${JSON.stringify(value)}`);
    return value;
  }

  // Open loads a page.
  async open(url: string): Promise<void> {
    await this.#send("POST", "/url", { url });
  }

  // Roles gives the computed role of each element a CSS selector matches, in document order.
  async roles(selector: string): Promise<string[]> {
    const found = await this.#send<Record<string, string>[]>("POST", "/elements", { using: "css selector", value: selector });
    return Promise.all(found.map(async (reference) => this.#send<string>("GET", `/element/${String(reference[element])}/computedrole`)));
  }

  // Close ends the session and stops the driver.
  async close(): Promise<void> {
    await this.#send("DELETE", "").catch(() => undefined);
    this.#driver.kill();
  }
}

// Page writes a page with the elements as they render on a server, styled by the Tailwind theme the package ships,
// and returns its address.
async function page(...elements: ReactElement[]): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "elements-engines-"));
  const root = fileURLToPath(new URL("../../..", import.meta.url));
  const input = join(directory, "input.css");
  await writeFile(input, `@import "${join(root, "node_modules/tailwindcss/index.css")}";\n@import "${join(root, "themes/tailwind.css")}";\n@source "${join(root, "src/components/react")}";\n`);
  const output = join(directory, "page.css");
  await new Promise<void>((resolve, reject) => {
    spawn(join(root, "node_modules/.bin/tailwindcss"), ["--input", input, "--output", output], { stdio: ["ignore", "ignore", "inherit"] }).on("exit", (code) => {
      // The stylesheet is ready once tailwindcss exits cleanly.
      if (code === 0) resolve();
      else reject(new Error(`tailwindcss exits with ${String(code)}`));
    });
  });
  const css = await readFile(output, "utf8");
  const html = join(directory, "page.html");
  await writeFile(html, `<!doctype html><html><head><meta charset="utf-8"><title>components</title><style>${css}</style></head><body>${elements.map((one) => renderToStaticMarkup(one)).join("")}</body></html>`);
  return pathToFileURL(html).href;
}

let url = "";

beforeAll(async () => {
  url = await page(
    createElement(CompareTable, {
      names: ["a"],
      header: [createElement("th", null, ""), createElement("th", null, "a")],
      rows: [{ group: "group" }, { cells: [createElement("th", null, "row"), createElement("td", null, "a")] }],
    }),
    createElement(Accordion, { type: "single", collapsible: true }, createElement(AccordionItem, { value: "a" }, createElement(AccordionTrigger, null, "question"), createElement(AccordionContent, null, "answer"))),
  );
}, 60_000);

// CI names every engine, so a missing browser or driver there fails the run.
test("CI names every engine", () => {
  expect(process.env["CI"] === undefined ? [] : engines.filter((engine) => engine.driver === undefined).map((engine) => engine.name)).toStrictEqual([]);
});

// Each engine runs the same checks in its own browser.
describe.each(engines)("$name", (engine) => {
  // The compare table reads as a table in the engine while its parts lay out as one grid, and the accordion and the
  // column menu keep their headings and buttons.
  test.skipIf(engine.driver === undefined)(
    "the components keep their roles",
    async () => {
      const session = await Session.start(engine, engine.driver ?? "");
      try {
        await session.open(url);
        expect(await session.roles("table, thead, tbody, tr, th, td")).toStrictEqual(["table", "rowgroup", "row", "columnheader", "columnheader", "rowgroup", "row", "cell", "row", "rowheader", "cell"]);
        expect(await session.roles("[data-slot=compare-table] button")).toStrictEqual(["button"]);
        expect(await session.roles("h3, h3 button")).toStrictEqual(["heading", "button"]);
      } finally {
        await session.close();
      }
    },
    60_000,
  );
});

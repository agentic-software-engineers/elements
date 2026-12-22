import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { assert, expect, onTestFinished, test, vi } from "vitest";
import { fixture } from "../../testing/fixture.ts";
import { chrome, windowColors } from "../window/window.ts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion.ts";
import { Avatars } from "./avatars.ts";
import { CompareTable } from "./compare-table.ts";
import { Window } from "./window.ts";

// React runs its updates inside act in these tests.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// Render mounts an element in a fresh container of the page, unmounts it once the test ends, and returns the container.
function render(element: ReactElement): HTMLElement {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(element);
  });
  onTestFinished(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });
  return container;
}

// Width sets the screen the page's media queries read, a phone below 768 pixels.
function width(pixels: number): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(max-width: 767px)" && pixels < 768,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
}

// Click presses an element as a pointer does.
function click(element: Element | null): void {
  assert.exists(element);
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

// The window draws its lights where the terminal frame draws them, from the one window of the style.
test("the window shares its lights with the terminal frame", () => {
  const container = render(createElement(Window, { title: fixture.name }, "body"));

  const found = [...container.querySelectorAll("circle")].map((circle) => ["cx", "cy", "r", "fill", "stroke"].map((name) => circle.getAttribute(name)));
  const drawn = chrome(400, 200, windowColors("theme"))
    .filter((part) => part.startsWith("<circle"))
    .map((part) => ["cx", "cy", "r", "fill", "stroke"].map((name) => new RegExp(` ${name}="([^"]*)"`).exec(part)?.[1] ?? null));

  expect(found).toStrictEqual(drawn);
  expect(container.textContent).toBe(`${fixture.name}body`);
});

// An accordion item opens on its trigger and shows its content.
test("an accordion item opens on its trigger", () => {
  const container = render(
    createElement(Accordion, { type: "single", collapsible: true }, createElement(AccordionItem, { value: "one" }, createElement(AccordionTrigger, null, "Question"), createElement(AccordionContent, null, "Answer"))),
  );
  const trigger = container.querySelector("button");

  click(trigger);

  expect(trigger?.getAttribute("aria-expanded")).toBe("true");
  expect(container.textContent).toContain("Answer");
});

// A compare table shows as many things as the width holds, the first ones first.
test("a compare table shows what the width holds", () => {
  const names = ["a", "b", "c", "d", "e"];
  const columns = (pixels: number): number => {
    width(pixels);
    const container = render(
      createElement(CompareTable, { names, header: [createElement("th", null, ""), ...names.map((name) => createElement("th", null, name))], rows: [{ cells: [createElement("td", null, "row"), ...names.map((name) => createElement("td", null, name))] }] }),
    );
    return container.querySelectorAll("thead th").length - 1;
  };

  expect([columns(1280), columns(390)]).toStrictEqual([4, 2]);
});

// The compare table names the roles of its parts, so it reads as a table while its parts lay out as one grid.
test("a compare table keeps its table roles", () => {
  const container = render(
    createElement(CompareTable, {
      names: ["a"],
      header: [createElement("th", null, ""), createElement("th", null, "a")],
      rows: [{ group: "group" }, { cells: [createElement("th", null, "row"), createElement("td", null, "a")] }],
    }),
  );

  const roles = [...container.querySelectorAll("table, thead, tbody, tr, th, td")].map((part) => part.getAttribute("role"));

  expect(roles).toStrictEqual(["table", "rowgroup", "row", "columnheader", "columnheader", "rowgroup", "row", "cell", "row", "rowheader", "cell"]);
});

// A role a cell brings itself stays on the cell.
test("a compare table keeps the role a cell brings", () => {
  const container = render(
    createElement(CompareTable, {
      names: ["a"],
      header: [createElement("td", { role: "columnheader" }, ""), createElement("th", null, "a")],
      rows: [{ cells: [createElement("td", { role: "rowheader" }, "row"), createElement("td", null, "a")] }],
    }),
  );

  const roles = [...container.querySelectorAll("th, td")].map((part) => part.getAttribute("role"));

  expect(roles).toStrictEqual(["columnheader", "columnheader", "rowheader", "cell"]);
});

// People gives as many logins as a test needs, each the fixture's name with its number.
function people(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${fixture.name}-${String(index + 1)}`);
}

// Each avatar links to its person's GitHub profile, with the login as the image's text.
test("the avatars link to the GitHub profiles", () => {
  const container = render(createElement(Avatars, { logins: fixture.logins }));

  const links = [...container.querySelectorAll("li a")].map((link) => [link.getAttribute("href"), link.querySelector("img")?.getAttribute("alt"), link.querySelector("img")?.getAttribute("src")]);

  expect(links).toStrictEqual([
    ["https://github.com/example%20user", "example user", "https://avatars.githubusercontent.com/example%20user?s=64"],
    ["https://github.com/test", "test", "https://avatars.githubusercontent.com/test?s=64"],
  ]);
});

// Each person reads once to the keyboard and to screen readers: through the link on the name, with the avatar's link
// left to the pointer.
test("the names carry the links for the keyboard", () => {
  const container = render(createElement(Avatars, { logins: fixture.logins }));

  const found = [...container.querySelectorAll("a")].map((link) => [link.closest("li") === null ? "name" : "avatar", link.getAttribute("aria-hidden"), link.getAttribute("tabindex")]);

  expect(found).toStrictEqual([
    ["avatar", "true", "-1"],
    ["avatar", "true", "-1"],
    ["name", null, null],
    ["name", null, null],
  ]);
});

// The names follow the stack as one list, each linked to its profile.
test("the avatars name their people as a list", () => {
  const names = (logins: string[]): string => render(createElement(Avatars, { logins })).querySelector("span")?.textContent ?? "";

  const found = [1, 2, 3, 5].map((count) => names(people(count)));

  expect(found).toStrictEqual(["example-1", "example-1 and example-2", "example-1, example-2 and example-3", "example-1, example-2, example-3, example-4 and example-5"]);
});

// A names map shows each person by name, with the login wherever the map leaves one out, while the links and the
// images' text stay on the logins.
test("the avatars show the names the map gives", () => {
  const [first, second] = fixture.logins;

  const container = render(createElement(Avatars, { logins: fixture.logins, names: { [first]: fixture.markup } }));

  const found = {
    text: container.querySelector("span")?.textContent,
    names: [...container.querySelectorAll("span a")].map((link) => [link.textContent, link.getAttribute("href")]),
    alts: [...container.querySelectorAll("img")].map((image) => image.getAttribute("alt")),
  };

  expect(found).toStrictEqual({
    text: `${fixture.markup} and ${second}`,
    names: [
      [fixture.markup, "https://github.com/example%20user"],
      [second, "https://github.com/test"],
    ],
    alts: [first, second],
  });
});

// A login that matches a name every object carries, such as "constructor", still shows as itself.
test("the avatars read only the names the map holds", () => {
  const container = render(createElement(Avatars, { logins: ["constructor", fixture.name], names: { [fixture.name]: fixture.markup } }));

  expect(container.querySelector("span")?.textContent).toBe(`constructor and ${fixture.markup}`);
});

// The stack shows up to five avatars, and the names list everyone.
test("the stack shows up to five avatars", () => {
  const container = render(createElement(Avatars, { logins: people(6) }));

  const found = [container.querySelectorAll("li").length, container.querySelectorAll("span a").length];

  expect(found).toStrictEqual([5, 6]);
});

// A loader names the address each avatar loads from, at the width the image needs.
test("the avatars load from the loader's address", () => {
  const loader = ({ login, width }: { login: string; width: number }) => `/avatars/${login}-${String(width)}.png`;

  const container = render(createElement(Avatars, { logins: [fixture.name], size: 20, loader }));

  expect(container.querySelector("img")?.getAttribute("src")).toBe(`/avatars/${fixture.name}-40.png`);
});

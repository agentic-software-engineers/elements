import { expect, test } from "vitest";
import { fixture } from "../../testing/fixture.ts";
import { parse as model } from "./model.ts";
import { parse } from "./view.ts";

// A person, a system with a container and a store holding a component, a partner, and one deployment.
const built = model(`people:
  user: {name: user, description: uses it}
systems:
  service:
    name: service
    description: serves
    containers:
      api: {name: api, kind: module, technology: Go, description: answers}
      store:
        name: store
        kind: daemon
        technology: SQL
        description: keeps
        components:
          index: {name: index, kind: module, technology: B-tree, description: finds}
  partner: {name: partner, external: true, kind: service, description: receives}
relationships:
  - {from: user, to: api, description: calls, technology: HTTPS}
  - {from: api, to: store, description: writes to, technology: SQL}
  - {from: api, to: index, description: reads, technology: SQL}
  - {from: store, to: partner, description: sends, technology: HTTPS}
deployments:
  live:
    name: live
    nodes:
      host:
        name: host
        kind: machine
        technology: Linux
        description: runs it
        instances: [api]
        infrastructure:
          wall: {name: wall, kind: module, technology: nftables, description: filters}
        nodes:
          db: {name: db, kind: module, technology: PostgreSQL, description: keeps data, instances: [store]}
    relationships:
      - {from: wall, to: api, description: lets in}
`);

// View reads a view of the model from its kind, scope and places.
function view(kind: string, scope: string, places: string, rest = ""): ReturnType<typeof parse> {
  return parse(`type: ${kind}\nscope: ${scope}\nplace:\n${places}${rest}`, built, "views/test.yaml");
}

// Lines lists each line of a view as its ends and its label.
function lines(found: ReturnType<typeof parse>): string[] {
  return found.routes.map((each) => `${each.from}>${each.to}: ${[...each.label.lines, ...each.label.technology].join(" ")}`);
}

const user = "  user: {at: [0, 0], size: [12, 4]}\n";

// Every kind of view takes its title from its kind and scope, as C4 asks of every diagram.
test("a view takes its title from its kind and scope", () => {
  const found = [view("context", "service", user), view("container", "service", user), view("component", "store", user), view("deployment", "live", "  host: {at: [0, 0], size: [16, 6]}\n")].map(
    (each) => each.title,
  );

  expect(found).toStrictEqual(["System Context diagram for service", "Container diagram for service", "Component diagram for store", "Deployment diagram for live"]);
});

// A view file may name its own title, which stands in place of the one its kind and scope give.
test("a view file's title replaces the title of its kind and scope", () => {
  const rest = `title: ${fixture.markup}\n`;

  const found = view("container", "service", user, rest);

  expect(found.title).toBe(fixture.markup);
});

// A title that is no text stops the view with its file and field.
test("a view file's title that is no text names its file", () => {
  const rest = `title: [${fixture.name}]\n`;

  const read = (): unknown => view("container", "service", user, rest);

  expect(read).toThrow("views/test.yaml: title is missing");
});

// A context view joins the person to the system that holds the container they call.
test("a context view lifts relationships to the systems", () => {
  const found = view("context", "service", `${user}  service: {at: [0, 12], size: [12, 4]}\n`);

  expect(lines(found)).toStrictEqual(["user>service: calls [HTTPS]"]);
});

// Relationships to a component show on its container, merged into one line with each description.
test("a container view merges the lines between one pair", () => {
  const found = view(
    "container",
    "service",
    `${user}  service: {at: [0, 10], size: [60, 8]}\n  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [40, 2], size: [12, 4]}\n`,
  );

  expect(lines(found)).toStrictEqual(["user>api: calls [HTTPS]", "api>store: writes to, reads [SQL]"]);
});

// A deployment view draws the relationships between the instances it places and those of the deployment itself.
test("a deployment view joins instances and infrastructure", () => {
  const found = view(
    "deployment",
    "live",
    "  host: {at: [0, 0], size: [70, 30]}\n  wall: {at: [1, 2], size: [18, 4]}\n  api: {at: [1, 14], size: [12, 4]}\n  db: {at: [40, 12], size: [20, 10]}\n  store: {at: [1, 2], size: [12, 4]}\n",
  );

  expect(lines(found)).toStrictEqual(["api>store: writes to, reads [SQL]", "wall>api: lets in"]);
});

// Each slip of a view names its file and where it sits.
test("a view names the place of each problem", () => {
  const box = "  service: {at: [0, 0], size: [40, 10]}\n";
  const cases: [string, string, string, string, RegExp][] = [
    ["sketch", "service", "", "", /views\/test.yaml: type is none of component, container, context, deployment/],
    ["context", "api", "", "", /scope names no software system of the model: api/],
    ["component", "service", "", "", /scope names no container of the model: service/],
    ["deployment", "service", "", "", /scope names no deployment of the model: service/],
    ["container", "service", "  index: {at: [0, 0], size: [1, 1]}\n", "", /place.index is no part of this container view/],
    ["container", "service", "  user: {at: [0, 0], size: [0, 1]}\n", "", /place.user.size is not at least one cell each way/],
    ["container", "service", "  user: {at: [0], size: [1, 1]}\n", "", /place.user.at is not a pair of whole numbers/],
    ["container", "service", "  user: {at: [0, 0], size: [1, 1], colour: teal}\n", "", /place.user.colour is a key beyond at, size/],
    ["container", "service", user, "routes:\n  - {from: user, to: api, lable: [1, 1]}\n", /routes\[0\].lable is a key beyond from, label, to, via/],
    ["container", "service", user, "colour: teal\n", /views\/test.yaml: colour is a key beyond exclude, place, routes, scope, title, type/],
    ["container", "service", "  user: {at: [-1, 0], size: [1, 1]}\n", "", /place.user.at is left of or above the view/],
    ["container", "service", `${box}  api: {at: [1, 1], size: [12, 4]}\n`, "", /place.api does not fit inside service/],
    ["container", "service", `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [8, 3], size: [12, 4]}\n`, "", /place.store overlaps place.api/],
    ["container", "service", user, "exclude:\n  - {from: user, to: store}\n", /exclude\[0\] names no relationship of the model from user to store/],
    ["container", "service", user, "routes:\n  - {from: user, to: api, via: [[1, 1]]}\n", /routes\[0\] names no line this view draws from user to api/],
    [
      "container",
      "service",
      `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [24, 2], size: [12, 4]}\n`,
      "routes:\n  - {from: api, to: store}\n",
      /routes\[0\] gives neither via nor label/,
    ],
    [
      "container",
      "service",
      `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [24, 5], size: [12, 4]}\n`,
      "routes:\n  - {from: api, to: store, via: [[5, 8], [6, 9]]}\n",
      /routes\[0\].via\[1\] does not line up with via\[0\]/,
    ],
    [
      "container",
      "service",
      `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [24, 5], size: [12, 4]}\n`,
      "routes:\n  - {from: api, to: store, via: [[30, 12]]}\n",
      /routes\[0\].via\[0\] lines up with no side of api/,
    ],
    [
      "container",
      "service",
      `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [24, 5], size: [12, 4]}\n`,
      "routes:\n  - {from: api, to: store, via: [[5, 0]]}\n",
      /routes\[0\].via\[0\] lines up with no side of store/,
    ],
    [
      "container",
      "service",
      `${box}  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [15, 2], size: [12, 4]}\n`,
      "",
      /the line from api to store has its label on place.api, give it a spot with a route's label/,
    ],
  ];

  // Each case fails with its own message.
  for (const [kind, scope, places, rest, problem] of cases) {
    expect(() => view(kind, scope, places, rest), `${kind} ${scope}\n${places}${rest}`).toThrow(problem);
  }
});

// A route may move a label off the boxes to a spot of its own.
test("a route moves a label to its spot", () => {
  const found = view(
    "container",
    "service",
    "  service: {at: [0, 0], size: [40, 10]}\n  api: {at: [1, 2], size: [12, 4]}\n  store: {at: [15, 2], size: [12, 4]}\n",
    "routes:\n  - {from: api, to: store, label: [10, 8]}\n",
  );

  expect(found.routes.map(({ label: { x, y } }) => [x, y])).toStrictEqual([[160 - 49.5, 128 - 16]]);
});

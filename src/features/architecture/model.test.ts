import { expect, test } from "vitest";
import { parse } from "./model.ts";

// A small system: a person, a system with two containers and a component, and a deployment of it.
const system = `people:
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
`;

const deployment = `deployments:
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
`;

// A model reads each element with its type and parent, its relationships, and its deployments.
test("a model reads elements, relationships and deployments", () => {
  const found = parse(`${system}relationships:\n  - {from: api, to: store, description: writes to, technology: SQL}\n${deployment}`);

  expect([
    [...found.elements.values()].map((each) => `${each.id}:${each.type}:${each.parent ?? ""}`),
    found.relationships,
    [...(found.environments.get("live")?.elements.values() ?? [])].map((each) => `${each.id}:${each.type}:${each.parent ?? ""}:${each.of ?? ""}`),
  ]).toStrictEqual([
    ["user:person:", "service:system:", "api:container:service", "store:container:service", "index:component:store"],
    [{ from: "api", to: "store", description: "writes to", technology: "SQL" }],
    ["host:node::", "api:container:host:api", "wall:infrastructure:host:"],
  ]);
});

// Each element and relationship the C4 checklist asks about names its file and field where it falls short.
test("a model names the field of each problem", () => {
  const cases: Record<string, RegExp> = {
    "people:\n  user: {name: user}\n": /model.yaml: people.user.description is missing/,
    "systems:\n  s: {name: s, description: d, containers: {c: {name: c, kind: module, description: d}}}\n": /systems.s.containers.c.technology is missing/,
    "systems:\n  s: {name: s, description: d, external: yes please}\n": /systems.s.external is neither true nor false/,
    "people:\n  a: {name: a, description: d}\nsystems:\n  a: {name: a, description: d}\n": /systems.a repeats the id a/,
    [`${system}relationships:\n  - {from: api, to: store, technology: SQL}\n`]: /relationships\[0\].description is missing/,
    [`${system}relationships:\n  - {from: api, to: store, description: writes to}\n`]: /relationships\[0\].technology is missing, a line between containers names its protocol/,
    [`${system}relationships:\n  - {from: api, to: ghost, description: d}\n`]: /relationships\[0\].to names no element of the model: ghost/,
    [`${system}deployments:\n  live: {name: live, nodes: {host: {name: host, kind: machine, description: d}}}\n`]: /deployments.live.nodes.host.technology is missing/,
    [`${system}deployments:\n  live: {name: live, nodes: {host: {name: host, kind: module, technology: t, description: d, instances: [index]}}}\n`]:
      /deployments.live.nodes.host.instances\[0\] names no container or software system of the model: index/,
    [`${system}deployments:\n  live: {name: live, nodes: {host: {name: host, kind: module, technology: t, description: d, instances: [api, api]}}}\n`]:
      /deployments.live.nodes.host.instances\[1\] repeats the id api in this deployment/,
    [`${system}relationships:\n  - {from: api, to: store, description: d, technology: t, tags: [loud]}\n`]:
      /relationships\[0\].tags\[0\] names a tag beyond control and traffic: loud/,
    [`${system}relationships:\n  - {from: api, to: store, description: d, technology: t, tags: [control, traffic]}\n`]:
      /relationships\[0\].tags holds more than one of control and traffic/,
    "people:\n  user: {name: user, description: d, kind: [one]}\n": /people.user.kind is missing/,
    [`${system}deployments:\n  live: {name: live, nodes: {host: {name: host, technology: t, description: d}}}\n`]: /deployments.live.nodes.host.kind is missing/,
    "systems:\n  s: {name: s, description: d, external: true}\n": /systems.s.kind is missing/,
    "people:\n  user: {name: user, description: d, kind: wizard}\n": /people.user.kind names a kind beyond app, cli, .*: wizard/,
    "people:\n  user: {name: user, description: builds the cage, and the VM}\n":
      /people.user.and the VM is a key beyond description, kind, name, and a value holding a comma takes quotes/,
    [`${system}relationships:\n  - {from: api, to: store, description: d, technology: t, label: x}\n`]: /relationships\[0\].label is a key beyond/,
    "people: {}\nsystem: {}\n": /model.yaml: system is a key beyond deployments, people, relationships, systems/,
    "people: [one]\n": /model.yaml: people is not a mapping/,
    "people: {a: {name: a}\n": /^model.yaml: Flow map/,
  };

  // Each case fails with its own message.
  for (const [text, problem] of Object.entries(cases)) {
    expect(() => parse(text), text).toThrow(problem);
  }
});

// Components in one container share a process, so their lines may leave the protocol open.
test("a line inside one container leaves its technology open", () => {
  const found = parse(
    `${system.replace("index: {name: index, kind: module, technology: B-tree, description: finds}", "index: {name: index, kind: module, technology: B-tree, description: finds}\n          cache: {name: cache, kind: module, technology: LRU, description: holds}")}relationships:\n  - {from: index, to: cache, description: fills}\n`,
  );

  expect(found.relationships).toStrictEqual([{ from: "index", to: "cache", description: "fills" }]);
});

// People and internal systems fall back on their own kind, instances keep the kind of what they run, and a
// relationship may name what it carries.
test("a model reads kinds and tags", () => {
  const found = parse(
    `${system}relationships:\n  - {from: api, to: store, description: writes to, technology: SQL, tags: [traffic]}\n${deployment}`,
  );

  expect([
    found.elements.get("user")?.kind,
    found.elements.get("service")?.kind,
    found.environments.get("live")?.elements.get("api")?.kind,
    found.relationships[0]?.tags,
  ]).toStrictEqual(["person", "system", "module", ["traffic"]]);
});

// A container and a component written in Go name the package they stand for.
test("containers and components name their Go packages", () => {
  const text = system.replace("api: {name: api,", "api: {package: cmd/api, name: api,").replace("index: {name: index,", "index: {package: internal/index, name: index,");

  const built = parse(text);

  expect([built.elements.get("api")?.package, built.elements.get("index")?.package, built.elements.get("user")?.package]).toStrictEqual(["cmd/api", "internal/index", undefined]);
});

// A person stands for no code, so a package on a person is a slip.
test("a person names no Go package", () => {
  const text = system.replace("user: {name: user,", "user: {package: cmd/user, name: user,");

  const found = () => parse(text);

  expect(found).toThrow("people.user.package is a key beyond");
});

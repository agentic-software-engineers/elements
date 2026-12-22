import { expect, test } from "vitest";
import { fixture } from "../../testing/fixture.ts";
import { check, matches, packages, type Package } from "./imports.ts";
import { parse } from "./model.ts";

// Model writes a system of three Go containers, the first holding a component, with the relationships it is given.
function model(packages: Readonly<Record<string, string>>, relationships: string): ReturnType<typeof parse> {
  const at = (id: string): string => (packages[id] === undefined ? "" : `package: ${packages[id]}, `);
  return parse(`systems:
  service:
    name: service
    description: serves
    containers:
      api:
        ${packages["api"] === undefined ? "" : `package: ${packages["api"]}\n        `}name: api
        kind: daemon
        technology: Go
        description: answers
        components:
          route: {${at("route")}name: route, kind: module, technology: Go, description: routes}
      work: {${at("work")}name: work, kind: daemon, technology: Go, description: works}
      store: {${at("store")}name: store, kind: daemon, technology: Go, description: keeps}
relationships:
${relationships}`);
}

// Entry writes one package as `go list -json` prints it, inside the fixture's module.
function entry(path: string, imports: readonly string[], module: string = fixture.module): string {
  const full = (each: string): string => (each === "." ? module : `${module}/${each}`);
  return JSON.stringify({ ImportPath: full(path), Doc: `Package says "${fixture.name}" in quotes.`, Module: { Path: module, Main: module === fixture.module }, Imports: ["context", ...imports.map(full)] }, null, "\t");
}

// One star stands for one path segment, two stars for any number, and anything else for itself.
test("a pattern fits the package paths its stars allow", () => {
  const found = [
    matches("internal/api", "internal/api"),
    matches("internal/*", "internal/api"),
    matches("internal/*", "internal/api/route"),
    matches("internal/**", "internal/api/route"),
    matches("internal/**", "internal"),
    matches("internal/api", "internal/apis"),
  ];

  expect(found).toStrictEqual([true, true, false, true, true, false]);
});

// The packages are the main module's own, each with the imports that stay inside the module, whatever the strings hold.
test("go list output reads as the module's packages", () => {
  const text = [entry(".", ["internal/api"]), entry("internal/api", []), entry("other", [], `${fixture.module}/dependency`)].join("\n");

  const found = packages(text);

  expect(found).toStrictEqual([
    { path: ".", imports: ["internal/api"] },
    { path: "internal/api", imports: [] },
  ]);
});

// A model whose arrows marked Go are exactly the imports between its boxes passes, and imports inside one box or by way
// of a package no box names count as the boxes' own.
test("a model matching the imports passes", () => {
  const built = model(
    { api: "cmd/api", route: "internal/route", work: "internal/work" },
    "  - {from: api, to: work, description: hands jobs to, technology: Go}\n  - {from: work, to: store, description: writes to, technology: SQL}\n",
  );
  const found: Package[] = [
    { path: "cmd/api", imports: ["internal/route", "internal/shared"] },
    { path: "internal/route", imports: [] },
    { path: "internal/shared", imports: ["internal/work"] },
    { path: "internal/work", imports: [] },
  ];

  expect(check(built, found)).toStrictEqual([]);
});

// Each way the model and the code can part names itself: a package the module lacks, a package two boxes share, an import
// with no arrow, and an arrow with no import, also between a container and its own component.
test("each difference between the model and the imports shows", () => {
  const built = model(
    { api: "cmd/api", route: "cmd/api", work: "internal/work", store: `internal/${fixture.name}` },
    "  - {from: work, to: store, description: writes to, technology: Go}\n  - {from: api, to: route, description: routes with, technology: Go}\n  - {from: route, to: work, description: hands jobs to, technology: Go}\n",
  );
  const found: Package[] = [
    { path: "cmd/api", imports: [] },
    { path: "internal/work", imports: ["cmd/api"] },
  ];

  expect(check(built, found)).toStrictEqual([
    "model.yaml: api and route both name the package cmd/api",
    "model.yaml: store names the package internal/example, which the module lacks",
    "internal/work imports cmd/api, and the model draws no Go arrow from work to route",
    "model.yaml: the Go arrow from work to store has no import from a package of work to one of store",
    "model.yaml: the Go arrow from api to route has no import from a package of api to one of route",
    "model.yaml: the Go arrow from route to work has no import from a package of route to one of work",
  ]);
});

// A Go arrow claims an import, so each of its boxes names the package to look in.
test("a Go arrow to a box without a package shows", () => {
  const built = model({ api: "cmd/api" }, "  - {from: api, to: work, description: hands jobs to, technology: Go}\n");

  expect(check(built, [{ path: "cmd/api", imports: [] }])).toStrictEqual(["model.yaml: the Go arrow from api to work joins work, which names no package"]);
});

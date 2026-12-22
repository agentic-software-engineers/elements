import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse as model, type Element, type Model } from "./model.ts";

// A Go package of the module, by its path inside the module, "." for the module's root, with the packages of the module
// it imports.
export interface Package {
  readonly path: string;
  readonly imports: readonly string[];
}

// Values splits the output of `go list -json`, one JSON object after another, into its objects. Quotes and braces are
// single code units, so the scan walks the text by them.
function values(text: string): unknown[] {
  const found: unknown[] = [];
  let depth = 0;
  let start = 0;
  let quoted = false;
  let escaped = false;
  // Each code unit moves the scan in or out of a string or an object.
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    // Inside a string an escape keeps the next character in it, and a plain quote ends it.
    if (quoted) {
      // The escaped character stays in the string.
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        quoted = false;
      }
      continue;
    }
    // A quote opens a string, braces open and close objects, and a closed top object is one value.
    if (char === '"') {
      quoted = true;
    } else if (char === "{") {
      start = depth === 0 ? index : start;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      // The top object ends here.
      if (depth === 0) {
        found.push(JSON.parse(text.slice(start, index + 1)));
      }
    }
  }
  return found;
}

// Packages reads the output of `go list -json ./...` into the packages of the main module, each with the module's
// packages it imports.
export function packages(text: string, file = "go list"): Package[] {
  return values(text).flatMap((value) => {
    const entry = value as { ImportPath?: unknown; Imports?: unknown; Module?: { Path?: unknown; Main?: unknown } };
    const root = entry.Module?.Path;
    // Only the main module's packages are the code the model stands for.
    if (entry.Module?.Main !== true || typeof root !== "string" || typeof entry.ImportPath !== "string") {
      return [];
    }
    const inside = (path: string): string | undefined => (path === root ? "." : path.startsWith(`${root}/`) ? path.slice(root.length + 1) : undefined);
    const path = inside(entry.ImportPath);
    // A package of the main module lies inside its path.
    if (path === undefined) {
      throw new Error(`${file}: ${entry.ImportPath} lies outside the module ${root}`);
    }
    const imports = (Array.isArray(entry.Imports) ? entry.Imports : []).filter((each): each is string => typeof each === "string");
    return [{ path, imports: imports.flatMap((each) => inside(each) ?? []) }];
  });
}

// Matches tells whether a package path fits a pattern, where one star stands for one segment and two stars for any
// number of them.
export function matches(pattern: string, path: string): boolean {
  const want = pattern.split("/");
  const have = path.split("/");
  // Fit walks both lists of segments from the given spots.
  const fit = (w: number, h: number): boolean => {
    // The pattern's end fits only the path's end.
    if (w === want.length) {
      return h === have.length;
    }
    const part = want[w];
    // Two stars take none or more segments.
    if (part === "**") {
      return fit(w + 1, h) || (h < have.length && fit(w, h + 1));
    }
    return h < have.length && (part === "*" || part === have[h]) && fit(w + 1, h + 1);
  };
  return fit(0, 0);
}

// Go tells whether a relationship is a call inside one Go program, which the model marks with the technology Go.
function go(technology: string | undefined): boolean {
  return (technology ?? "").split(",").some((each) => each.trim() === "Go");
}

// Check compares the model with the module's packages both ways: every package a box names exists, every import from
// one box's package to another's has a Go arrow between them, and every Go arrow has such an import. Packages no box
// names pass their imports through, so an import by way of them counts for the box that makes it. It returns each
// difference it finds, in order.
export function check(built: Model, found: readonly Package[]): string[] {
  const problems: string[] = [];
  const boxes = [...built.elements.values()].filter((each): each is Element & { package: string } => each.package !== undefined);
  const owner = new Map<string, Element>();
  const mine = new Map(boxes.map((box) => [box.id, found.filter((each) => matches(box.package, each.path)).map((each) => each.path)]));
  // Each box names packages the module has.
  for (const box of boxes) {
    // A box's package is part of the module.
    if (mine.get(box.id)?.length === 0) {
      problems.push(`model.yaml: ${box.id} names the package ${box.package}, which the module lacks`);
    }
  }
  // Each package belongs to the box whose pattern matches the fewest packages, so a container's wide pattern leaves its
  // components' packages to them.
  for (const { path } of found) {
    const claims = boxes.filter((box) => mine.get(box.id)?.includes(path)).map((box) => ({ box, count: mine.get(box.id)?.length ?? 0 }));
    const fewest = Math.min(...claims.map((each) => each.count));
    const narrowest = claims.filter((each) => each.count === fewest);
    const [first, second] = narrowest;
    // Boxes equally narrow over one package leave its imports unclear.
    if (second !== undefined) {
      problems.push(`model.yaml: ${narrowest.map((each) => each.box.id).join(" and ")} both name the package ${path}`);
    } else if (first !== undefined) {
      owner.set(path, first.box);
    }
  }
  const byPath = new Map(found.map((each) => [each.path, each]));
  // Reach finds the boxes a package's imports lead to, passing through packages no box names, each with the first way
  // there: the box's package and the unnamed packages on the way. A direct import stands before a way through others.
  const reach = (path: string, seen: Set<string>): Map<string, { readonly to: string; readonly through: readonly string[] }> => {
    const out = new Map<string, { readonly to: string; readonly through: readonly string[] }>();
    // Each import is a box's package or a step on the way to one.
    for (const next of byPath.get(path)?.imports ?? []) {
      const box = owner.get(next);
      // A named package ends the way at its box, and an unnamed one passes it on once.
      if (box !== undefined) {
        // The direct import replaces a way through others, and the first direct import stays.
        if (out.get(box.id)?.through.length !== 0) {
          out.set(box.id, { to: next, through: [] });
        }
      } else if (!seen.has(next)) {
        seen.add(next);
        // The boxes behind the unnamed package join the ones found so far, with the package on their way.
        for (const [id, way] of reach(next, seen)) {
          out.set(id, out.get(id) ?? { to: way.to, through: [next, ...way.through] });
        }
      }
    }
    return out;
  };
  // Within tells whether one element holds the other, where their imports stay inside one box.
  const within = (inner: string, outer: string): boolean => {
    // Each step goes one parent out.
    for (let at = built.elements.get(inner)?.parent; at !== undefined; at = built.elements.get(at)?.parent) {
      // A parent on the way holds the inner element.
      if (at === outer) {
        return true;
      }
    }
    return false;
  };
  const used = new Map<string, { readonly how: string; readonly direct: boolean }>();
  // Each package of a box adds the boxes its imports reach.
  for (const [path, box] of owner) {
    // Each box reached is a dependency of this one, apart from the box itself.
    for (const [id, way] of reach(path, new Set([path]))) {
      const direct = way.through.length === 0;
      // The first import to a box stands for all of them, a direct one before a way through others, and names the
      // packages it passes through.
      if (id !== box.id && (direct ? used.get(`${box.id}>${id}`)?.direct !== true : !used.has(`${box.id}>${id}`))) {
        used.set(`${box.id}>${id}`, { how: direct ? `${path} imports ${way.to}` : `${path} reaches ${way.to} by way of ${way.through.join(", ")}`, direct });
      }
    }
  }
  const drawn = new Set(built.relationships.filter((each) => go(each.technology)).map((each) => `${each.from}>${each.to}`));
  // Every import between boxes has its arrow, apart from imports between a box and the boxes it holds, which stay
  // inside it.
  for (const [key, { how }] of used) {
    const [from = "", to = ""] = key.split(">");
    // An import between separate boxes that the model leaves undrawn is a difference.
    if (!drawn.has(key) && !within(from, to) && !within(to, from)) {
      problems.push(`${how}, and the model draws no Go arrow from ${from} to ${to}`);
    }
  }
  // Every Go arrow has its import.
  for (const key of drawn) {
    const [from = "", to = ""] = key.split(">");
    const ends = [from, to].filter((id) => built.elements.get(id)?.package === undefined);
    // A Go arrow joins two boxes that name their packages, and one of the first imports one of the second.
    if (ends.length > 0) {
      problems.push(`model.yaml: the Go arrow from ${from} to ${to} joins ${ends.join(" and ")}, which ${ends.length === 1 ? "names" : "name"} no package`);
    } else if (!used.has(key)) {
      problems.push(`model.yaml: the Go arrow from ${from} to ${to} has no import from a package of ${from} to one of ${to}`);
    }
  }
  return problems;
}

// Imports checks an architecture folder's model against the output of `go list -json ./...` in a file, and returns
// every difference it finds.
export async function imports(folder: string, list: string): Promise<string[]> {
  const built = model(await readFile(join(folder, "model.yaml"), "utf8"));
  return check(built, packages(await readFile(list, "utf8"), list));
}

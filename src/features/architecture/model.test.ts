import assert from "node:assert/strict";
import { test } from "node:test";
import { neutral } from "../../theme/neutral.ts";
import { parse } from "./model.ts";

const kinds = "kinds:\n  part: {color: caption}\n";

// A model reads its kinds with their theme colors, its elements and its relationships.
test("a model reads kinds, elements and relationships", () => {
  const found = parse(`${kinds}elements:\n  a: {kind: part, name: A}\n  b: {kind: part, name: B, in: a}\nrelationships:\n  - {from: a, to: b, line: traffic}\n`);

  assert.deepEqual(
    [found.kinds, found.elements.get("b"), found.relationships],
    [
      [{ id: "part", name: "part", color: neutral.caption }],
      { id: "b", kind: { id: "part", name: "part", color: neutral.caption }, name: "B", parent: "a" },
      [{ from: "a", to: "b", line: "traffic" }],
    ],
  );
});

// Each slip names its file and the field it sits in.
test("a model names the field of each problem", () => {
  const cases = {
    "kinds:\n  part: {color: purple}\n": /model.yaml: kinds.part.color names no theme color, pick one of /,
    [`${kinds}elements:\n  a: {kind: part}\n`]: /model.yaml: elements.a.name is missing/,
    [`${kinds}elements:\n  a: {kind: box, name: A}\n`]: /model.yaml: elements.a.kind names no kind of the model: box/,
    [`${kinds}elements:\n  a: {kind: part, name: A, in: z}\n`]: /model.yaml: elements.a.in names no element of the model: z/,
    [`${kinds}elements:\n  a: {kind: part, name: A, in: b}\n  b: {kind: part, name: B, in: a}\n`]: /model.yaml: elements.a.in leads in a circle/,
    [`${kinds}elements:\n  a: {kind: part, name: A}\nrelationships:\n  - {from: a, to: z, line: traffic}\n`]:
      /model.yaml: relationships\[0\].to names no element of the model: z/,
    [`${kinds}elements:\n  a: {kind: part, name: A}\nrelationships:\n  - {from: a, to: a, line: data}\n`]:
      /model.yaml: relationships\[0\].line is neither control nor traffic/,
    "kinds: [one]\n": /model.yaml: kinds is not a mapping/,
    "kinds: {part: {color: caption}\n": /^Error: model.yaml: Flow map/,
  };

  // Each case fails with its own message.
  for (const [text, problem] of Object.entries(cases)) {
    assert.throws(() => parse(text), problem, text);
  }
});

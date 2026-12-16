import { expect, test } from "vitest";
import { blend, mix } from "./neutral.ts";
import { colors } from "./tokens.ts";

// A mix at its ends is the color it starts or ends at.
test("a mix at its ends keeps each color", () => {
  const found = [mix(0), mix(1)];

  expect(found).toStrictEqual([colors.harborNight, colors.foam]);
});

// A mix halfway takes the middle of each channel.
test("a mix halfway meets in the middle", () => {
  const found = mix(0.5);

  expect(found).toBe("#818585");
});

// A blend moves each channel of one color toward another.
test("a blend moves toward its target", () => {
  const found = blend("#000000", "#ff8040", 0.5);

  expect(found).toBe("#804020");
});

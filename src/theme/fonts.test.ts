import { readFileSync } from "node:fs";
import * as hb from "harfbuzzjs";
import { expect, test } from "vitest";
import { fixture } from "../testing/fixture.ts";
import { fallbacks, file } from "./families.ts";
import { embed, spans } from "./fonts.ts";

const artwork = new URL("../../artwork/", import.meta.url);

// Draws tells whether a font file has its own glyph for a character.
function draws(path: string, character: string): boolean {
  const font = new hb.Font(new hb.Face(new hb.Blob(readFileSync(new URL(path, artwork)))));
  const buffer = new hb.Buffer();
  buffer.addText(character);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  return buffer.getGlyphInfos()[0]?.codepoint !== 0;
}

// A range lists single code points and spans of them, each as its first and last code point.
test("a unicode range reads as its spans", () => {
  expect(spans("U+2315, U+2800-28FF")).toStrictEqual([
    [0x2315, 0x2315],
    [0x2800, 0x28ff],
  ]);
});

// Each fallback draws every character of its range, and those are characters the mono font leaves to it.
test("each mono fallback draws the characters it stands in for", () => {
  // Each fallback covers its whole range.
  for (const fallback of fallbacks("mono")) {
    const characters = spans(fallback.unicodeRange).flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, index) => String.fromCodePoint(first + index)));

    expect(characters.filter((each) => !draws(fallback.file, each))).toStrictEqual([]);
    expect(characters.filter((each) => draws(file("mono"), each))).toStrictEqual([]);
  }
});

// Text the mono font draws on its own carries the mono face alone.
test("text in the mono font embeds the mono face alone", async () => {
  const found = await embed(fixture.name, ["mono"]);

  expect(found.match(/font-family:'[^']+'/g)).toStrictEqual(["font-family:'Geist Mono'"]);
});

// Text with characters the mono font lacks carries each fallback at its one weight and range.
test("text beyond the mono font embeds the fallbacks for its characters", async () => {
  const found = await embed(`❯ ⣾ ${fixture.name}`, ["mono"]);

  expect(found.match(/font-family:'[^']+';[^s]*/g)).toStrictEqual([
    "font-family:'Geist Mono';font-weight:100 900;",
    "font-family:'DejaVu Sans Mono';font-weight:400;unicode-range:U+2315, U+25B8, U+2713, U+2717, U+276F;",
    "font-family:'DejaVu Sans Mono';font-weight:700;unicode-range:U+2315, U+25B8, U+2713, U+2717, U+276F;",
    "font-family:'Cascadia Mono';font-weight:400;unicode-range:U+2800-28FF;",
    "font-family:'Cascadia Mono';font-weight:700;unicode-range:U+2800-28FF;",
  ]);
});

import { embed } from "../../theme/fonts.ts";
import { document, families, words, type Drawing } from "./drawing.ts";

// Embedded writes a drawing as an SVG file that carries the fonts its text uses, cut to its characters, so it shows
// the same on any machine.
export async function embedded(drawing: Drawing): Promise<string> {
  const named = families(drawing);
  return document(drawing, named.length === 0 ? "" : await embed(words(drawing), named));
}

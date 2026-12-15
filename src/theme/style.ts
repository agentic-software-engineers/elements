import { readFileSync } from "node:fs";

// The artwork folder holds a copy of the ASE style and icons at the artwork commit its commit file names, two levels
// up from this module both in the sources and in the built package.
const artwork = new URL("../../artwork/", import.meta.url);

// A kind is what an element is at run time, drawn with the icon of its name and described by its use.
export interface Kind {
  readonly icon: string;
  readonly use: string;
}

// Kinds reads the kinds of the style, each with an icon of the icon set.
function read(): ReadonlyMap<string, Kind> {
  const tokens: unknown = JSON.parse(readFileSync(new URL("style/tokens.json", artwork), "utf8"));
  const found = typeof tokens === "object" && tokens !== null && "kinds" in tokens ? tokens.kinds : undefined;
  // The style lists its kinds as a mapping of names.
  if (typeof found !== "object" || found === null) {
    throw new Error("artwork/style/tokens.json: kinds is not a mapping");
  }
  return new Map(
    Object.entries(found).map(([name, value]: [string, unknown]): [string, Kind] => {
      // Each kind names its icon and its use.
      if (typeof value !== "object" || value === null || !("icon" in value) || !("use" in value) || typeof value.icon !== "string" || typeof value.use !== "string") {
        throw new Error(`artwork/style/tokens.json: kinds.${name} is not an icon and a use`);
      }
      return [name, { icon: value.icon, use: value.use }];
    }),
  );
}

// The kinds an element may name, in the order the style lists them.
export const kinds = read();


import { parse } from "yaml";

// Fields are the keys and values of one YAML mapping.
export type Fields = Readonly<Record<string, unknown>>;

// A reader reads one YAML file and names the file and the field in every problem it finds.
export class Reader {
  readonly file: string;

  constructor(file: string) {
    this.file = file;
  }

  // Fail stops at a problem of a field.
  fail(where: string, problem: string): never {
    throw new Error(`${this.file}: ${where} ${problem}`);
  }

  // Document reads the text of the file into its top mapping.
  document(text: string): Fields {
    let value: unknown;
    // The YAML parser names the line of a problem in its message.
    try {
      value = parse(text);
    } catch (error) {
      throw new Error(`${this.file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    return this.mapping(value, "the document");
  }

  // Mapping reads a value as a mapping.
  mapping(value: unknown, where: string): Fields {
    // A missing value, a list or a scalar holds no fields.
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return this.fail(where, "is not a mapping");
    }
    return value as Fields;
  }

  // Known checks that a mapping holds only the keys its place takes, which also catches a value a bare comma split
  // in two.
  known(fields: Fields, keys: readonly string[], where: string): Fields {
    const stray = Object.keys(fields).find((key) => !keys.includes(key));
    // Every key is one the place takes.
    if (stray !== undefined) {
      this.fail(
        where === "" ? stray : `${where}.${stray}`,
        `is a key beyond ${keys.toSorted().join(", ")}, and a value holding a comma takes quotes`,
      );
    }
    return fields;
  }

  // Text reads a text field that must be there.
  text(fields: Fields, name: string, where: string): string {
    const value = fields[name];
    // A missing field and one of another kind both leave the text unknown.
    if (typeof value !== "string" || value === "") {
      return this.fail(where === "" ? name : `${where}.${name}`, "is missing");
    }
    return value;
  }

  // Maybe reads a text field that may be left out.
  maybe(fields: Fields, name: string, where: string): string | undefined {
    return fields[name] === undefined ? undefined : this.text(fields, name, where);
  }

  // Entries reads a field holding a mapping of named entries, each a mapping too, in the order the file gives them.
  entries(fields: Fields, name: string, where: string): [string, Fields][] {
    const value = fields[name];
    // A field left out holds no entries.
    if (value === undefined) {
      return [];
    }
    const at = where === "" ? name : `${where}.${name}`;
    return Object.entries(this.mapping(value, at)).map(([key, entry]) => [key, this.mapping(entry, `${at}.${key}`)]);
  }

  // Items reads a field holding a list.
  items(fields: Fields, name: string, where: string): readonly unknown[] {
    const value = fields[name];
    // A field left out holds no items.
    if (value === undefined) {
      return [];
    }
    // Any other value than a list is a slip of the writer.
    if (!Array.isArray(value)) {
      return this.fail(where === "" ? name : `${where}.${name}`, "is not a list");
    }
    return value;
  }

  // Pair reads a list of two whole numbers, as a place or a size on the grid.
  pair(value: unknown, where: string): readonly [number, number] {
    // A pair is exactly two whole numbers.
    if (!Array.isArray(value) || value.length !== 2 || !value.every((each) => Number.isInteger(each))) {
      return this.fail(where, "is not a pair of whole numbers");
    }
    return [value[0] as number, value[1] as number];
  }
}

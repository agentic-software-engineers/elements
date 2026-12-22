// The example values every test draws from, built from the names RFC 2606 reserves for documentation.
export const fixture = {
  // A name for a window, a title or any one thing.
  name: "example",
  // A name with markup characters, which a drawing escapes.
  markup: "example <test>",
  // GitHub logins, the first with a space, which a link encodes.
  logins: ["example user", "test"],
  // A Go module path under the domain RFC 2606 reserves.
  module: "example.com/example",
} as const;

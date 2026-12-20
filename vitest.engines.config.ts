import { defineConfig } from "vitest/config";

// The engine tests drive real browsers, so they run on their own, with the browsers and drivers named in the
// environment.
export default defineConfig({
  test: {
    name: "engines",
    environment: "node",
    include: ["src/**/*.engines.test.ts"],
  },
});

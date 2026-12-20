import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // References change only when a run asks for it with --update, locally as in CI.
    update: "none",
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.dom.test.ts", "src/**/*.engines.test.ts"],
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.dom.test.ts"],
        },
      },
    ],
  },
});

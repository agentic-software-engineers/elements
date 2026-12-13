import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import js from "@eslint/js";
import type { Linter } from "eslint";
import { defineConfig, globalIgnores } from "eslint/config";
import importX from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";

// Boundaries keeps imports flowing one way, app to features to the shared folders,
// with each feature on its own, as Bulletproof React lays out a project.
export function boundaries(root: string): Linter.Config {
  const folder = join(root, "src", "features");
  // Each folder under src/features is one feature, and a project starts with none.
  const features = existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory())
    : [];
  return {
    files: ["**/*.ts"],
    plugins: { "import-x": importX },
    rules: {
      "import-x/no-restricted-paths": [
        "error",
        {
          basePath: root,
          zones: [
            ...features.map((feature) => ({
              target: `./src/features/${feature.name}`,
              from: "./src/features",
              except: [`./${feature.name}`],
              message: "A feature stays on its own, and shares code through the shared folders.",
            })),
            {
              target: "./src/features",
              from: "./src/app",
              message: "Features serve the app, so the app imports them.",
            },
            {
              target: ["./src/components", "./src/testing", "./src/theme"],
              from: ["./src/app", "./src/features"],
              message: "Shared folders serve every feature, so they import none.",
            },
          ],
        },
      ],
    },
  };
}

export default defineConfig(
  // The build writes dist from the sources, which the lint already reads.
  globalIgnores(["dist/"]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // node:test runs and awaits each test it registers, so its calls stand on their own.
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            { from: "package", name: ["describe", "it", "suite", "test"], package: "node:test" },
          ],
        },
      ],
    },
  },
  boundaries(import.meta.dirname),
);

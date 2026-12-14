# Contributing

## Changes

- **Branches** ideally start from an issue, carry one change each, and land on main through a pull request as one squashed commit.
- **Commits** start with the kind of change and a scope from `.github/tools/commitlint.json`, followed by a short summary.
- **Descriptions** of pull requests and issues stay slim and minimal, about 2–3 sentences on average.
- **Updates** of dependencies arrive from the Renovate bot, one pull request per update.

## Code

- **Checks** run with `npm run check` before each push, the same command CI runs.
- **Comments** state a step's intent, in abstract terms, so they stay accurate as the concrete details change. Every branch and loop carries one, on the line above it.
- **Folders** follow one direction: `src/app` uses `src/features`, and features use the shared folders `src/components`, `src/testing` and `src/theme`. Each feature keeps to its own folder under `src/features`, and ESLint enforces the direction.
- **Tests** come first, so a change starts with a test that fails without it, and the implementation then makes it pass.

## Releases

- **Versions** are left to the release-please bot, whose pull request raises the first number for breaking changes, the second for new features, and the third for fixes.
- **Releases** go out when that pull request merges. Its tag stages the package on npm with provenance, trusted through the publish workflow alone, and it goes live once a maintainer approves it under Staged Packages on npmjs.com with two-factor authentication.

## Tests

- **Files** sit next to the code they cover, as `<name>.test.ts` for the Node test runner.
- **Names** state the behavior under test, and a comment above each test repeats it as a sentence.
- **Bodies** check one behavior each, in setup, action and check set apart by blank lines.
- **Goldens** are the SVG files in `testdata`, refreshed with `node --test --test-update-snapshots`, and a change reviews them as pictures.

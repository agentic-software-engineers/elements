# Contributing

## Changes

- **Branches** ideally start from an issue, carry one change each, and land on main through a pull request as one squashed commit.
- **Commits** start with the kind of change and a scope from `.github/tools/commitlint.json`, followed by a short summary.
- **Descriptions** of pull requests and issues stay slim and minimal, about 2–3 sentences on average.
- **Updates** of dependencies arrive from the Renovate bot, one pull request per update.

## Code

- **Checks** run with `npm run check` before each push, the same command CI runs.
- **Tests** come first, next to the code they cover, as `<name>.test.ts` for the Node test runner.
- **Folders** follow one direction: `src/app` uses `src/features`, and features use the shared folders `src/components`, `src/testing` and `src/theme`. Each feature keeps to its own folder under `src/features`, and ESLint enforces the direction.

## Releases

- **Versions** are left to the release-please bot, whose pull request raises the first number for breaking changes, the second for new features, and the third for fixes.
- **Releases** go out when that pull request merges.

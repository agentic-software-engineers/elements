# elements

Elements draws software as code: real terminal screens, the navigation trees they form, and architecture diagrams, each as SVG from files kept in a repository.

## Use

```sh
elements terminal screen.ansi > screen.svg
```

`elements terminal` reads a terminal screen kept as text with ANSI escape codes and draws it as an SVG frame in the ASE colors, on the 16 px grid.

## Develop

Elements runs on Node, which executes the TypeScript directly.

```sh
npm ci
npm run check
```

`npm run check` checks the types, lints on them, and runs the tests.

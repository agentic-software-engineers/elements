<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/ase/badge/dark.png">
    <img src="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/ase/badge/light.png" alt="Built by agents, harnessed by Agentic Software Engineers" width="100%">
  </picture>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/elements/logo/mark/color.svg" alt="elements logo" width="170">
</p>

<h1 align="center">elements</h1>

<p align="center">
  <b>Real screens. Drawn as code. Always current.</b>
</p>

Elements draws software as code: real terminal screens, the navigation trees they form, and architecture diagrams, each as SVG from files kept in a repository.

## Use

```sh
npx @agentic-software-engineers/elements terminal screen.ansi > screen.svg
npx @agentic-software-engineers/elements navigation walk/ pictures/
```

`elements terminal` reads a terminal screen kept as text with ANSI escape codes and draws it as an SVG frame in the ASE colors, on the 16 px grid.

`elements navigation` reads a menu walk, a `walk.json` beside the screens it names, and draws its tree: an overview with every branch of the first question folded, and one picture per branch that unfolds it to every end.

## Develop

Elements runs on Node, which executes the TypeScript directly. The package on npm carries the JavaScript `npm run build` writes to `dist`.

```sh
npm ci
npm run check
```

`npm run check` checks the types, lints on them, and runs the tests.

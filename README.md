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
  <b>Write the source. Push the code. Get the SVG.</b>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@agentic-software-engineers/elements"><img src="https://img.shields.io/npm/v/@agentic-software-engineers/elements" alt="npm version"></a>
</p>

Elements draws software as code: real terminal screens, the navigation trees they form, and architecture diagrams, each as SVG from files kept in a repository.

## Use

```sh
npx @agentic-software-engineers/elements terminal screen.ansi > screen.svg
npx @agentic-software-engineers/elements navigation walk/ pictures/
npx @agentic-software-engineers/elements architecture architecture/ pictures/
```

`elements terminal` reads a terminal screen kept as text with ANSI escape codes and draws it as an SVG frame in the ASE colors, on the 16 px grid.

`elements navigation` reads a menu walk, a `walk.json` beside the screens it names, and draws its tree: an overview with every branch of the first question folded, and one picture per branch that unfolds it to every end.

`elements architecture` reads a C4 model and its views, and draws one picture per view. The folder holds a `model.yaml` and a `views` folder:

```yaml
# model.yaml: every kind with a theme color, every element with its kind and the element it sits in, every relationship
kinds:
  unit: {name: unit, color: signalTeal}
  part: {name: part, color: caption}
elements:
  unit: {kind: unit, name: unit}
  gateway: {kind: part, name: gateway, in: unit, technology: Go, description: takes every request}
  worker: {kind: part, name: worker, in: unit}
relationships:
  - {from: gateway, to: worker, line: traffic}
```

```yaml
# views/overview.yaml: the title, and a spot and size in cells of 16 px for each element the view shows
title: overview
place:
  unit: {at: [0, 0], size: [24, 14]}
  gateway: {at: [1, 2], size: [22, 5]}
  worker: {at: [1, 9], size: [22, 3]}
```

A spot counts from the top left of the nearest element the view places around it, which draws as a panel. A view draws every relationship between the elements it places, as a straight line or a step, and `routes` shapes a line through points of its own, `exclude` leaves one out. Every name, spot and point is checked, and a problem names its file and field.

## Develop

Elements runs on Node, which executes the TypeScript directly. The package on npm carries the JavaScript `npm run build` writes to `dist`.

```sh
npm ci
npm run check
```

`npm run check` checks the types, lints on them, and runs the tests.

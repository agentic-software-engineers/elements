<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/brand/ase/badge/dark.png">
    <img src="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/brand/ase/badge/light.png" alt="Built by agents, harnessed by Agentic Software Engineers" width="100%">
  </picture>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/agentic-software-engineers/artwork/main/projects/elements/logo/mark/color.svg" alt="elements logo" width="170">
</p>

<h1 align="center">elements</h1>

<p align="center">
  <b>Pick the component. Build the view. Get the look.</b>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@agentic-software-engineers/elements"><img src="https://img.shields.io/npm/v/@agentic-software-engineers/elements" alt="npm version"></a>
</p>

## Install

```sh
npm install @agentic-software-engineers/elements
```

## What it ships

| Entry | What you get |
|---|---|
| `elements` | The command line that draws terminal screens, navigation trees and architecture diagrams as SVG |
| `@agentic-software-engineers/elements/icons` | The ASE line icons as React components, each as `Name` and `NameIcon` |
| `@agentic-software-engineers/elements/themes` | The ASE theme as `--ase-*` CSS variables, light on `:root` and dark under `.dark` |
| `@agentic-software-engineers/elements/themes/tailwind` | The theme for Tailwind v4, with utilities such as `bg-ase-canvas` and a `dark:` variant that follows `.dark` |

## Icons

```tsx
import { ChevronDownIcon } from "@agentic-software-engineers/elements/icons"

<ChevronDownIcon className="size-4" />
```

| Prop | Default | Effect |
|---|---|---|
| `size` | `16` | Width and height in pixels |
| `color` | `currentColor` | Stroke color |
| `strokeWidth` | `1.5` | Stroke width at the drawn size |
| `absoluteStrokeWidth` | `false` | Keeps the stroke width in pixels at any size |

The props follow lucide-react, and every other prop goes to the `<svg>`. An icon stays hidden from assistive technology until an `aria-*`, `role` or `title` prop describes it.

## Themes

```css
@import "tailwindcss";
@import "@agentic-software-engineers/elements/themes/tailwind";
```

| Variable | Holds |
|---|---|
| `--ase-canvas`, `--ase-surface` | The page and the panels on it |
| `--ase-ink`, `--ase-muted`, `--ase-line` | Text, quieter text and outlines |
| `--ase-accent-stroke`, `--ase-accent-text`, `--ase-accent-fill` | The accent for lines, text and fills |
| `--ase-alert`, `--ase-caution` | Errors and warnings |
| `--ase-font-sans`, `--ase-font-mono` | Geist and Geist Mono, each with system fonts after it |
| `--ase-radius-element`, `--ase-radius-chip` | Corner radii |

Put the `dark` class on an ancestor, such as `<html>`, to switch to the dark roles. The theme names Geist and Geist Mono, and your app loads them, for example with the `geist` package.

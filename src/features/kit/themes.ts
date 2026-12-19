import { shadow } from "../../components/window/window.ts";
import { stack } from "../../theme/families.ts";
import { measures, modes, roles, terminal, windowStyle, type Lights, type Mode } from "../../theme/style.ts";
import { colors } from "../../theme/tokens.ts";

// Kebab writes a camelCase name in kebab-case.
function kebab(name: string): string {
  return name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

// Color writes a role as CSS, mixed toward transparent where it fills at a share.
function color(value: string, opacity: number): string {
  return opacity === 1 ? value : `color-mix(in srgb, ${value} ${String(Math.round(opacity * 100))}%, transparent)`;
}

// Names lists the roles of a mode, which every mode shares.
function names(mode: Mode): string {
  return roles(mode)
    .map((role) => role.name)
    .sort()
    .join(" ");
}

// Variables writes the roles of a mode as --ase- variables, then the colors its terminal screens draw in as
// --ase-terminal- variables: the default text, the page, and the 16 named colors by index.
function variables(mode: Mode): string[] {
  const screen = terminal(mode);
  return [
    ...roles(mode).map((role) => `  --ase-${kebab(role.name)}: ${color(role.value, role.opacity)};`),
    `  --ase-terminal-foreground: ${screen.foreground};`,
    `  --ase-terminal-background: ${screen.background};`,
    ...screen.named.map((value, index) => `  --ase-terminal-${String(index)}: ${value};`),
    ...frame(mode),
  ];
}

// Frame writes the colors of a mode's window as --ase-window- variables: the bar, its lights, the title, the border,
// the body and the shadow.
function frame(mode: Mode): string[] {
  const style = windowStyle(mode);
  const names: readonly (keyof Lights)[] = ["close", "minimize", "zoom", "closeRing", "minimizeRing", "zoomRing"];
  const lights = names.map((name) => `  --ase-window-lights-${kebab(name)}: ${style.lights.colors[name]};`);

  return [
    `  --ase-window-bar-fill: ${style.bar.fill};`,
    `  --ase-window-bar-rule: ${style.bar.rule};`,
    ...lights,
    `  --ase-window-title-color: ${style.title.color};`,
    `  --ase-window-border: ${style.border};`,
    `  --ase-window-body-fill: ${style.body};`,
    `  --ase-window-shadow: ${shadow(style)};`,
  ];
}

// Measures writes the window's measures as --ase-window- variables, which every mode shares.
function windowMeasures(): string[] {
  const style = windowStyle("light");
  return [
    `  --ase-window-bar-height: ${String(style.bar.height)}px;`,
    `  --ase-window-bar-padding: ${String(style.bar.padding)}px;`,
    `  --ase-window-lights-size: ${String(style.lights.size)}px;`,
    `  --ase-window-lights-gap: ${String(style.lights.gap)}px;`,
    `  --ase-window-title-font: var(--ase-font-${style.title.family});`,
    `  --ase-window-title-size: ${String(style.title.size)}px;`,
    `  --ase-window-title-weight: ${String(style.title.weight)};`,
    `  --ase-window-radius: ${String(style.radius)}px;`,
    `  --ase-window-stroke: ${String(style.stroke)}px;`,
  ];
}

// Theme writes the ASE theme as CSS variables: the brand colors, fonts and measures once, the light roles on the
// root and the dark roles under the dark class.
export function theme(): string {
  // A mode that names other roles than the first leaves a variable without a value.
  if (modes.some((mode) => names(mode) !== names("light"))) {
    throw new Error("the modes name different roles");
  }
  const brand = Object.entries(colors).map(([name, value]) => `  --ase-${kebab(name)}: ${value};`);
  return [
    "/* The ASE theme, written from the artwork copy by src/features/kit/themes.ts. */",
    ":root {",
    ...brand,
    `  --ase-font-sans: ${stack("sans")};`,
    `  --ase-font-mono: ${stack("mono")};`,
    `  --ase-radius-element: ${String(measures.radius)}px;`,
    `  --ase-radius-chip: ${String(measures.chip)}px;`,
    `  --ase-stroke: ${String(measures.stroke)}px;`,
    `  --ase-hairline: ${String(measures.hairline)}px;`,
    ...windowMeasures(),
    "  color-scheme: light;",
    ...variables("light"),
    "}",
    "",
    ".dark {",
    "  color-scheme: dark;",
    ...variables("dark"),
    "}",
    "",
  ].join("\n");
}

// Tailwind writes the Tailwind v4 theme that brings the ASE variables in as utilities, such as bg-ase-canvas,
// font-ase-mono and rounded-ase-element, with the dark variant following the dark class, the accordion's animations,
// and the components' sources for the page's Tailwind to read.
export function tailwind(): string {
  const role = roles("light").map((each) => `  --color-ase-${kebab(each.name)}: var(--ase-${kebab(each.name)});`);
  const brand = Object.keys(colors).map((name) => `  --color-ase-${kebab(name)}: var(--ase-${kebab(name)});`);
  return [
    "/* The ASE theme for Tailwind v4, written from the artwork copy by src/features/kit/themes.ts. */",
    '@import "./ase.css";',
    "",
    "/* The components draw with these utilities, so the page's Tailwind reads their sources. */",
    '@source "../dist/components/react";',
    "",
    "@custom-variant dark (&:is(.dark *));",
    "",
    "@theme inline {",
    ...brand,
    ...role,
    "  --font-ase-sans: var(--ase-font-sans);",
    "  --font-ase-mono: var(--ase-font-mono);",
    "  --radius-ase-element: var(--ase-radius-element);",
    "  --radius-ase-chip: var(--ase-radius-chip);",
    "  --animate-ase-accordion-down: ase-accordion-down 200ms ease-out;",
    "  --animate-ase-accordion-up: ase-accordion-up 200ms ease-out;",
    "",
    "  @keyframes ase-accordion-down {",
    "    from { height: 0; }",
    "    to { height: var(--radix-accordion-content-height); }",
    "  }",
    "",
    "  @keyframes ase-accordion-up {",
    "    from { height: var(--radix-accordion-content-height); }",
    "    to { height: 0; }",
    "  }",
    "}",
    "",
  ].join("\n");
}

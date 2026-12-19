"use client";

import { createElement, type ReactNode } from "react";
import { stack } from "../../theme/families.ts";
import { lights, shadow, variable, windowColors, type Colors } from "../window/window.ts";
import { classes } from "./classes.ts";

// The props of a window: its title, the colors it draws in, a class for its size and place, and its content.
export interface WindowProps {
  readonly title?: string;
  readonly colors?: Colors;
  readonly className?: string;
  readonly children?: ReactNode;
}

// Window frames its content in the style's window, the same window a terminal frame draws: the bar with the three
// lights and the title, the rule below it, the border, the body and the shadow. Its colors follow the page's theme
// unless a mode is given.
export function Window({ title = "", colors = "theme", className, children }: WindowProps) {
  const style = windowColors(colors);
  const bar = style.bar.height;
  const drawn = lights(style);
  const last = drawn.at(-1);
  const width = last === undefined ? 0 : last.cx + style.lights.size / 2;
  return createElement(
    "div",
    {
      "data-slot": "window",
      className: classes("flex flex-col overflow-hidden", className),
      style: {
        border: `${String(style.stroke)}px solid ${style.border}`,
        borderRadius: style.radius,
        background: style.body,
        boxShadow: colors === "theme" ? variable("window-shadow") : shadow(style),
      },
    },
    createElement(
      "div",
      {
        "data-slot": "window-bar",
        className: "relative flex flex-none items-center justify-center",
        style: {
          height: bar,
          background: style.bar.fill,
          borderBottom: `${String(style.stroke)}px solid ${style.bar.rule}`,
          fontFamily: stack(style.title.family),
          fontSize: style.title.size,
          fontWeight: style.title.weight,
          color: style.title.color,
        },
      },
      createElement(
        "svg",
        { "aria-hidden": true, className: "absolute top-0 left-0", width, height: bar, viewBox: `0 0 ${String(width)} ${String(bar)}` },
        ...drawn.map((light, index) => createElement("circle", { key: index, cx: light.cx, cy: light.cy, r: light.r, fill: light.fill, stroke: light.ring, strokeWidth: light.stroke })),
      ),
      title,
    ),
    // The body scrolls content wider or taller than the window, as a code block on GitHub does, and a live terminal
    // that fits its grid to the body fills it exactly.
    createElement("div", { "data-slot": "window-body", className: "min-h-0 flex-1 overflow-auto" }, children),
  );
}

import { createElement, forwardRef, type ForwardRefExoticComponent, type RefAttributes, type SVGProps } from "react";

// The line icons are drawn on a 16 pixel grid with a 1.5 pixel round stroke in the current color.
export const grid = 16;
export const stroke = 1.5;

// A shape is one element of an icon: its tag and its attributes.
export type Shape = readonly [tag: "circle" | "ellipse" | "path" | "rect", attributes: Readonly<Record<string, string>>];

// The props of an icon follow lucide-react: a size, a color, a stroke width that can hold its pixels at any size, and
// every prop of an SVG element.
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "ref"> {
  readonly size?: number | string;
  readonly color?: string;
  readonly strokeWidth?: number | string;
  readonly absoluteStrokeWidth?: boolean;
}

// An icon is a React component that draws one icon of the set and forwards its ref to the SVG element.
export type Icon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

// Pascal writes a kebab-case name in PascalCase.
export function pascal(name: string): string {
  return name.replaceAll(/(?:^|-)([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());
}

// Icon makes the component of one icon from its shapes, with the classes ase-icon and ase-icon-<name>.
export function icon(name: string, shapes: readonly Shape[]): Icon {
  const component = forwardRef<SVGSVGElement, IconProps>(
    ({ size = grid, color = "currentColor", strokeWidth = stroke, absoluteStrokeWidth = false, className, children, ...rest }, ref) => {
      // An icon is decoration that assistive technology passes over, unless an aria, role or title prop with a value
      // describes it, as lucide-react's hasA11yProp reads it.
      const labelled = Object.entries(rest).some(([key, value]) => (key.startsWith("aria-") || key === "role" || key === "title") && value != null);
      return createElement(
        "svg",
        {
          ref,
          xmlns: "http://www.w3.org/2000/svg",
          width: size,
          height: size,
          viewBox: `0 0 ${String(grid)} ${String(grid)}`,
          fill: "none",
          stroke: color,
          strokeWidth: absoluteStrokeWidth ? (Number(strokeWidth) * grid) / Number(size) : strokeWidth,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          className: ["ase-icon", `ase-icon-${name}`, className].filter(Boolean).join(" "),
          ...(labelled ? {} : { "aria-hidden": true }),
          ...rest,
        },
        ...shapes.map(([tag, attributes], index) => createElement(tag, { key: index, ...attributes })),
        children,
      );
    },
  );
  component.displayName = pascal(name);
  return component;
}

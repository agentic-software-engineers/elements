"use client";

import { createElement, type ComponentProps } from "react";
import { Accordion as Primitive } from "radix-ui";
import { classes } from "./classes.ts";
import { ChevronDown } from "./icons.ts";

// Accordion holds items that each open to show their content, one at a time or several, as its type says.
export function Accordion(props: ComponentProps<typeof Primitive.Root>) {
  return createElement(Primitive.Root, props);
}

// An accordion item is one question and its answer, parted from the next by a line.
export function AccordionItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return createElement(Primitive.Item, { className: classes("border-b border-ase-line last:border-b-0", className), ...props });
}

// An accordion trigger is the item's heading, which opens and closes it, with a chevron that turns as it opens.
export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return createElement(
    Primitive.Header,
    { className: "flex" },
    createElement(
      Primitive.Trigger,
      {
        className: classes(
          "flex flex-1 items-start justify-between gap-4 rounded-ase-element py-4 text-left text-sm font-medium outline-none transition-all hover:underline focus-visible:ring-2 focus-visible:ring-ase-accent-stroke disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg]:rotate-180",
          className,
        ),
        ...props,
      },
      children,
      createElement(ChevronDown, { className: "pointer-events-none size-4 shrink-0 translate-y-0.5 text-ase-muted transition-transform duration-200" }),
    ),
  );
}

// An accordion content is the item's answer, which slides open and closed.
export function AccordionContent({ className, children, ...props }: ComponentProps<typeof Primitive.Content>) {
  return createElement(
    Primitive.Content,
    { className: "overflow-hidden text-sm data-[state=closed]:animate-ase-accordion-up data-[state=open]:animate-ase-accordion-down", ...props },
    createElement("div", { className: classes("pt-0 pb-4", className) }, children),
  );
}

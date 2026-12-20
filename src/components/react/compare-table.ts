"use client";

import { cloneElement, createElement, Fragment, useState, useSyncExternalStore, type ReactElement } from "react";
import { Popover } from "radix-ui";
import { classes } from "./classes.ts";
import { Check, ChevronsUpDown, Columns } from "./icons.ts";

// A row of the table: its cells, or the name of the group heading the rows below it.
export type Row = { readonly cells: readonly ReactElement[] } | { readonly group: string };

// A legend entry names what a mark in the table means.
export interface Legend {
  readonly name: string;
  readonly icon: ReactElement;
}

// The props of a compare table: the names of the things it compares, its header row, its rows, the legend of its
// marks, and a class for its place.
export interface CompareTableProps {
  readonly names: readonly string[];
  readonly header: readonly ReactElement[];
  readonly rows: readonly Row[];
  readonly legend?: readonly Legend[];
  readonly className?: string;
}

// A phone shows two things beside each other and a wider screen four, so each column keeps room to read.
const phone = "(max-width: 767px)";

// Most gives the most things the width holds, following the screen as it changes.
function useMost(): number {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(phone);
      query.addEventListener("change", change);
      return () => {
        query.removeEventListener("change", change);
      };
    },
    () => (window.matchMedia(phone).matches ? 2 : 4),
    () => 4,
  );
}

// CompareTable compares things side by side: the row labels, then one column for each thing. A menu above it chooses
// the things to show, up to the most the width holds, starting with the first ones. On phones the menu spans the table.
export function CompareTable({ names, header, rows, legend = [], className }: CompareTableProps) {
  const most = useMost();
  const [chosen, choose] = useState<readonly boolean[] | null>(null);
  // The things chosen, kept to the first ones within the most the width holds.
  const shown = (chosen ?? names.map(() => true)).reduce<boolean[]>((kept, on) => [...kept, on && kept.filter(Boolean).length < most], []);
  const count = shown.filter(Boolean).length;
  // Each cell names its role, so the table reads as a table while its parts lay out as one grid. A header cell heads
  // its column in the header row and its row in the body, and a role the cell brings itself stays.
  const cells = (row: readonly ReactElement[], head: boolean): ReactElement[] =>
    row
      .filter((_, index) => index === 0 || shown[index - 1] === true)
      .map((cell, index) => {
        const roled = cell as ReactElement<{ role?: string }>;
        return createElement(Fragment, { key: index }, cloneElement(roled, { role: roled.props.role ?? (cell.type === "th" ? (head ? "columnheader" : "rowheader") : "cell") }));
      });
  const grouped = rows.some((row) => "group" in row);
  const toggle = (index: number): void => {
    choose(shown.map((on, other) => (other === index ? !on : on)));
  };

  const menu = createElement(
    Popover.Root,
    null,
    createElement(
      Popover.Trigger,
      {
        className:
          "flex items-center gap-2 rounded-ase-element border border-ase-line bg-ase-surface px-3 py-2 text-sm font-medium text-ase-ink transition-colors hover:bg-ase-accent-fill data-[state=open]:border-ase-accent-stroke max-md:w-full",
      },
      createElement(Columns, { className: "size-4 text-ase-muted" }),
      "Columns",
      createElement("span", { className: "ms-auto ps-2 text-xs font-normal text-ase-muted" }, `${String(count)} of ${String(names.length)}`),
      createElement(ChevronsUpDown, { className: "size-4 text-ase-muted" }),
    ),
    createElement(
      Popover.Portal,
      null,
      createElement(
        Popover.Content,
        {
          align: "end",
          sideOffset: 4,
          className: "z-50 flex min-w-(--radix-popover-trigger-width) flex-col rounded-ase-element border border-ase-line bg-ase-surface p-1 text-sm text-ase-ink shadow-(--ase-window-shadow)",
        },
        // The last thing shown stays, so the table always compares something, and others join while fewer than the
        // most are shown.
        ...names.map((name, index) =>
          createElement(
            "button",
            {
              key: name,
              type: "button",
              role: "checkbox",
              "aria-checked": shown[index],
              disabled: shown[index] === true ? count === 1 : count === most,
              onClick: () => {
                toggle(index);
              },
              className: "group flex items-center gap-2.5 rounded-ase-chip px-3 py-2 text-start hover:bg-ase-accent-fill disabled:opacity-50 disabled:hover:bg-transparent",
            },
            createElement(
              "span",
              { className: "flex size-4 shrink-0 items-center justify-center rounded-ase-chip border border-ase-line group-aria-checked:border-ase-accent-stroke group-aria-checked:bg-ase-accent-stroke" },
              createElement(Check, { className: "hidden size-full text-ase-surface group-aria-checked:block", strokeWidth: 3 }),
            ),
            name,
          ),
        ),
      ),
    ),
  );

  // A grid whose columns share the width alike, each as tall as its row's content. A group's name spans the row above
  // its rows, which step in under it. The roles keep the table, its row groups and its rows known to assistive
  // technology, as the grid lays them out.
  const table = createElement(
    "table",
    {
      role: "table",
      className:
        "grid w-full text-sm *:contents [&_:is(th,td)]:grid [&_:is(th,td)]:content-center [&_:is(th,td)]:border-b [&_:is(th,td)]:border-ase-line [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2 [&_th]:text-start [&_th]:font-semibold [&_tr]:contents",
      style: { gridTemplateColumns: `repeat(${String(count + 1)}, minmax(7rem, 1fr))` },
    },
    createElement("thead", { role: "rowgroup" }, createElement("tr", { role: "row" }, ...cells(header, true))),
    createElement(
      "tbody",
      { role: "rowgroup", className: grouped ? "[&_tr:not([data-group])>td:first-child]:ps-5" : undefined },
      ...rows.map((row, index) =>
        "group" in row
          ? createElement(
              "tr",
              { key: index, role: "row", "data-group": "" },
              createElement("td", { role: "cell", colSpan: count + 1, className: "col-span-full bg-ase-canvas py-1.5 text-start text-xs font-semibold tracking-wider text-ase-muted uppercase" }, row.group),
            )
          : createElement("tr", { key: index, role: "row" }, ...cells(row.cells, false)),
      ),
    ),
  );

  // What each mark in the table means.
  const marks =
    legend.length === 0
      ? null
      : createElement(
          "ul",
          { className: "mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ase-muted" },
          ...legend.map(({ name, icon }) => createElement("li", { key: name, className: "flex items-center gap-1.5" }, createElement("span", { "aria-hidden": true, className: "inline-flex" }, icon), name)),
        );

  return createElement(
    "div",
    { "data-slot": "compare-table", className: classes("my-6", className) },
    createElement("div", { className: "mb-3 flex justify-end" }, menu),
    createElement("div", { className: "relative overflow-auto", tabIndex: 0 }, table),
    marks,
  );
}

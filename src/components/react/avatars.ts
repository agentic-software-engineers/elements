import { createElement } from "react";
import { classes } from "./classes.ts";

// A loader gives the address of a login's avatar at the width in pixels the image needs.
export type AvatarLoader = (props: { readonly login: string; readonly width: number }) => string;

// The props of an avatar stack: the GitHub logins it names, in order, the first five of which show in the stack, the
// name to show for a login, the size of one avatar in pixels, the loader that gives each image's address, whether the
// stack spreads out on hover and on focus, and a class for its place.
export interface AvatarsProps {
  readonly logins: readonly string[];
  readonly names?: Readonly<Record<string, string>>;
  readonly size?: number;
  readonly loader?: AvatarLoader;
  readonly spread?: boolean;
  readonly className?: string;
}

// GitHub's avatar host serves the image by login directly, at the width asked for.
export const github: AvatarLoader = ({ login, width }) => `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${String(width)}`;

// The stack shows up to five avatars, and each after the first tucks this share of its width under the one before.
const most = 5;
const tuck = 0.55;

// Each avatar after the first sits under the one before it, with a ring cut out of it where they meet, so every face
// stays clear. Spreading moves them apart and lifts the cut, easing in a fifth of a second, or at once where the reader
// asks for reduced motion.
const stacked =
  "not-first:-ms-(--ase-avatars-tuck) not-first:[mask-image:radial-gradient(#000_70%,transparent_71%),linear-gradient(#000_0_0)] not-first:[mask-repeat:no-repeat] not-first:[mask-composite:exclude] not-first:[mask-size:calc(100%_+_4px)_calc(100%_+_4px),auto] not-first:[mask-position:calc((var(--ase-avatars-tuck)_-_var(--ase-avatars-size))_-_2px)_center,0_0]";
const spreading =
  "transition-[margin,mask-position,mask-size] duration-200 ease-in-out motion-reduce:transition-none group-hover/avatars:not-first:ms-1 group-focus-within/people:not-first:ms-1 group-hover/avatars:not-first:[mask-size:100%_100%,auto] group-focus-within/people:not-first:[mask-size:100%_100%,auto] group-hover/avatars:not-first:[mask-position:calc(var(--ase-avatars-size)_*_-1)_center,0_0] group-focus-within/people:not-first:[mask-position:calc(var(--ase-avatars-size)_*_-1)_center,0_0]";

// Profile gives the address of a login's GitHub profile.
function profile(login: string): string {
  return `https://github.com/${encodeURIComponent(login)}`;
}

// Avatars shows people as a stack of round GitHub avatars followed by their names, as "a, b and c", each the name the
// names map gives its login or else the login itself. Each avatar after the first sits under the one before it, and the
// stack spreads out on hover and while a name holds keyboard focus, so every face shows in full. Each name links to the
// person's GitHub profile, and so does each avatar for the pointer, outside the tab order and the accessibility tree,
// so a screen reader names each person once. Each image loads from the loader's address, GitHub's avatar host by
// default.
export function Avatars({ logins, names = {}, size = 32, loader = github, spread = true, className }: AvatarsProps) {
  const shown = logins.slice(0, most);
  const overlap = size * tuck;
  // The stack keeps the width it takes at rest, so spreading lays over what follows instead of moving it.
  const width = size + (shown.length - 1) * (size - overlap);
  // The map holds the names given for logins, its own keys only.
  const named = new Map(Object.entries(names));
  const people = logins.map((login) => ({ login, name: named.get(login) ?? login }));
  const parts = new Intl.ListFormat("en-GB", { type: "conjunction" }).formatToParts(people.map((person) => person.name));
  // Each name of the list belongs to the person at its place among the names.
  const linked = parts.map((part, index) => ({ part, person: people[parts.slice(0, index).filter((each) => each.type === "element").length] }));

  return createElement(
    "div",
    { "data-slot": "avatars", className: classes("flex items-center gap-2", spread && "group/people", className) },
    createElement(
      "div",
      { className: "relative shrink-0", style: { width, height: size } },
      createElement(
        "ul",
        {
          // The stack sits on the page's color, so it covers what it spreads over.
          className: classes("absolute start-0 top-0 flex w-max rounded-full bg-ase-canvas", spread && "group/avatars hover:z-10 group-focus-within/people:z-10"),
          style: { "--ase-avatars-size": `${String(size)}px`, "--ase-avatars-tuck": `${String(overlap)}px` },
        },
        ...shown.map((login, index) =>
          createElement(
            "li",
            { key: login, className: classes("relative shrink-0 rounded-full", stacked, spread && spreading), style: { width: size, height: size, zIndex: most - index } },
            createElement(
              "a",
              // The name after the stack carries the link for the keyboard and for screen readers.
              { href: profile(login), "aria-hidden": true, tabIndex: -1, className: "block size-full rounded-full" },
              // The image loads at twice the size for sharp screens.
              createElement("img", { src: loader({ login, width: size * 2 }), alt: login, width: size, height: size, loading: "lazy", className: "block size-full rounded-full bg-ase-surface" }),
            ),
          ),
        ),
      ),
    ),
    createElement(
      "span",
      { className: "text-sm text-ase-muted" },
      // Each name links to the profile of its login, in the order of the logins, and the words between the names stay
      // plain.
      ...linked.map(({ part, person }, index) =>
        part.type === "element" && person !== undefined
          ? createElement("a", { key: index, href: profile(person.login), className: "font-semibold text-ase-ink hover:underline" }, part.value)
          : part.value,
      ),
    ),
  );
}

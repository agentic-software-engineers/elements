import { createElement } from "react";
import { classes } from "./classes.ts";

// A loader gives the address of a login's avatar at the width in pixels the image needs.
export type AvatarLoader = (props: { readonly login: string; readonly width: number }) => string;

// The props of an avatar stack: the GitHub logins it shows, in order, the size of one avatar in pixels, the loader
// that gives each image's address, and a class for its place.
export interface AvatarsProps {
  readonly logins: readonly string[];
  readonly size?: number;
  readonly loader?: AvatarLoader;
  readonly className?: string;
}

// GitHub's avatar host serves the image by login directly, at the width asked for.
export const github: AvatarLoader = ({ login, width }) => `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${String(width)}`;

// Avatars shows people as a row of round GitHub avatars, each overlapping the one before it with a ring in the page's
// color between them. Each avatar loads from the loader's address, GitHub's avatar host by default, links to the
// person's GitHub profile and names their login on hover and on focus, coming to the front as it does.
export function Avatars({ logins, size = 32, loader = github, className }: AvatarsProps) {
  return createElement(
    "ul",
    { "data-slot": "avatars", className: classes("flex -space-x-2", className) },
    ...logins.map((login) =>
      createElement(
        "li",
        { key: login, className: "relative hover:z-10 focus-within:z-10" },
        createElement(
          "a",
          {
            href: `https://github.com/${encodeURIComponent(login)}`,
            className: "group relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ase-accent-stroke",
          },
          // The image loads at twice the size for sharp screens.
          createElement("img", {
            src: loader({ login, width: size * 2 }),
            alt: "",
            width: size,
            height: size,
            loading: "lazy",
            className: "block rounded-full bg-ase-surface ring-2 ring-ase-canvas",
          }),
          createElement(
            "span",
            {
              className:
                "pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-ase-chip border border-ase-line bg-ase-surface px-2 py-1 font-ase-mono text-xs whitespace-nowrap text-ase-ink opacity-0 shadow-(--ase-window-shadow) transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
            },
            login,
          ),
        ),
      ),
    ),
  );
}

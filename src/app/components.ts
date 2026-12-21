// The components entry: the ASE components for React pages that need React alone, drawn with the theme's Tailwind
// utilities, which themes/tailwind brings in together with the sources that use them. They hold no state, so they
// render in server components as in client components. The components built on Radix each have an entry of their own,
// so a page takes radix-ui on only where it uses one of them.
export { type AvatarLoader, Avatars, type AvatarsProps } from "../components/react/avatars.ts";
export { Window, type WindowProps } from "../components/react/window.ts";
export type { Colors } from "../components/window/window.ts";

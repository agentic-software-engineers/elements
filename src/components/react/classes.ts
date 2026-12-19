// Classes joins the classes a component sets with the ones its caller adds, the caller's last.
export function classes(...names: readonly (string | false | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

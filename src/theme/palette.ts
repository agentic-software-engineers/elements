import { colors } from "./tokens.ts";

// The 16 named terminal colors. ASE tokens fill the colors the brand defines, and the
// others keep the defaults of xterm.js (src/browser/Types.ts, DEFAULT_ANSI_COLORS).
export const ansi = [
  // black
  colors.harborNight,
  // red
  "#cc0000",
  // green
  "#4e9a06",
  // yellow
  "#c4a000",
  // blue
  colors.oceanBlue,
  // magenta
  "#75507b",
  // cyan
  colors.currentCyan,
  // white
  colors.foam,
  // bright black
  "#555753",
  // bright red
  "#ef2929",
  // bright green
  "#8ae234",
  // bright yellow
  "#fce94f",
  // bright blue
  "#729fcf",
  // bright magenta
  "#ad7fa8",
  // bright cyan
  colors.signalTeal,
  // bright white
  colors.foam,
] as const;

// The six steps each channel of the xterm color cube takes.
const steps = [0x00, 0x5f, 0x87, 0xaf, 0xd7, 0xff] as const;

// Hex writes one channel as two hex digits.
function hex(channel: number): string {
  return channel.toString(16).padStart(2, "0");
}

// Rgb writes a true color, packed as 0xRRGGBB, as a CSS hex color.
export function rgb(value: number): string {
  return `#${hex((value >> 16) & 0xff)}${hex((value >> 8) & 0xff)}${hex(value & 0xff)}`;
}

// Palette resolves an index of the 256-color palette: the 16 named colors,
// then the 6 × 6 × 6 color cube, then the 24 grays.
export function palette(index: number): string {
  // The named colors come from the table above.
  const named = ansi[index];
  if (named !== undefined) {
    return named;
  }
  // The cube spreads its colors over red, green and blue in steps of six.
  if (index < 232) {
    const i = index - 16;
    const step = (n: number): number => steps[n % 6] ?? 0;
    return `#${hex(step(Math.floor(i / 36)))}${hex(step(Math.floor(i / 6)))}${hex(step(i))}`;
  }
  // The grays climb from near black in steps of ten.
  const gray = 8 + (index - 232) * 10;
  return `#${hex(gray)}${hex(gray)}${hex(gray)}`;
}

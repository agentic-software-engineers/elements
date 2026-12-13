// The ASE colors, as artwork keeps them in colors/tokens.json.
export const colors = {
  // Background
  harborNight: "#0d0f0f",
  // Accent, start of the tide gradient
  signalTeal: "#4bdfcb",
  // Accent, middle of the tide gradient
  currentCyan: "#27bbe5",
  // Cargo gradient end
  oceanBlue: "#3798dc",
  // End of the tide gradient
  deepOcean: "#3b6fe0",
  // Text on Harbor Night, light background
  foam: "#f5fafa",
} as const;

// The hull and wave gradient, from its start to its end.
export const tide = [colors.signalTeal, colors.currentCyan, colors.deepOcean] as const;

// The monospace fonts the website sets text in, the font-mono stack of Tailwind.
export const font = `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`;

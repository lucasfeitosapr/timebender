// Project colors (docs/THEMING.md, "Project palette").
// Seven hues in a fixed, validated order. Never cycled: an eighth project does not
// reuse a hue, it gets the neutral "rest" color. Pinning a hue per project (so colors
// never move when projects are removed or reordered) arrives with the sidebar, step 05.

export const PROJECT_HUES = [
  "orchid",
  "lagoon",
  "coral",
  "ocean",
  "sunflower",
  "berry",
  "leaf",
] as const;

export type ProjectHue = (typeof PROJECT_HUES)[number];

/** CSS color for a palette slot. The value is a token, so themes can restyle it. */
export function projectColor(slot: number): string {
  const hue = Number.isInteger(slot) && slot >= 0 ? PROJECT_HUES[slot] : undefined;
  return hue ? `var(--project-${hue})` : "var(--project-rest)";
}

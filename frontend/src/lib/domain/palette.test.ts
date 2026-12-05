import { describe, expect, it } from "vitest";
import { PROJECT_HUES, projectColor } from "./palette";

describe("projectColor", () => {
  it("assigns hues in the fixed validated order", () => {
    expect(PROJECT_HUES).toEqual([
      "orchid",
      "lagoon",
      "coral",
      "ocean",
      "sunflower",
      "berry",
      "leaf",
    ]);
    expect(projectColor(0)).toBe("var(--project-orchid)");
    expect(projectColor(6)).toBe("var(--project-leaf)");
  });

  it("never cycles: past the seventh hue a project gets the neutral color", () => {
    expect(projectColor(7)).toBe("var(--project-rest)");
    expect(projectColor(30)).toBe("var(--project-rest)");
  });

  it("rejects negative or fractional slots", () => {
    expect(projectColor(-1)).toBe("var(--project-rest)");
    expect(projectColor(1.5)).toBe("var(--project-rest)");
  });
});

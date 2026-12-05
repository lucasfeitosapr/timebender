import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs, toAttributes } from "./prefs";

describe("parsePrefs", () => {
  it("returns defaults for missing or broken input", () => {
    expect(parsePrefs(undefined)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(42)).toEqual(DEFAULT_PREFS);
  });

  it("keeps valid fields and replaces invalid ones with defaults", () => {
    expect(parsePrefs({ theme: "eco", bars: "flat", aero: 3 })).toEqual({
      theme: "eco",
      bars: "flat",
      aero: 3,
    });
    expect(parsePrefs({ theme: "vaporwave", bars: "matte", aero: 9 })).toEqual(DEFAULT_PREFS);
  });

  it("accepts a JSON string (as stored in localStorage)", () => {
    expect(parsePrefs(JSON.stringify({ bars: "flat" })).bars).toBe("flat");
  });
});

describe("toAttributes", () => {
  it("maps prefs to the data-* attributes the CSS reads", () => {
    expect(toAttributes({ theme: "eco", bars: "gloss", aero: 2 })).toEqual({
      "data-theme": "eco",
      "data-bars": "gloss",
      "data-aero": "2",
    });
  });
});

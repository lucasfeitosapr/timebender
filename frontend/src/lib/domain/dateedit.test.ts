import { describe, expect, it } from "vitest";
import type { Task } from "../api/types";
import { checkDraft, describeDates, draftOf, refusal, writeSummary } from "./dateedit";

const task = (start: string | null, end: string | null): Task => ({
  id: "cards/site/gallery.md",
  title: "Gallery",
  project: "site",
  status: "todo",
  status_raw: "todo",
  start,
  end,
  estimate_minutes: null,
  updated: null,
  rev: "r1",
});

describe("draftOf", () => {
  it("fills the inputs from the task, empty when a date is missing", () => {
    expect(draftOf(task("2026-12-03", null))).toEqual({ start: "2026-12-03", end: "" });
    expect(draftOf(task(null, null))).toEqual({ start: "", end: "" });
  });
});

describe("checkDraft", () => {
  it("turns empty inputs into null (remove that date)", () => {
    expect(checkDraft(task("2026-12-03", "2026-12-05"), { start: "", end: "" })).toEqual({
      ok: true,
      start: null,
      end: null,
      same: false,
    });
  });

  it("says when nothing changed, so no write is needed", () => {
    const t = task("2026-12-03", "2026-12-05");
    expect(checkDraft(t, { start: "2026-12-03", end: "2026-12-05" })).toMatchObject({
      ok: true,
      same: true,
    });
  });

  it("accepts one-day tasks and either date alone", () => {
    const t = task(null, null);
    expect(checkDraft(t, { start: "2026-12-03", end: "2026-12-03" }).ok).toBe(true);
    expect(checkDraft(t, { start: "2026-12-03", end: "" }).ok).toBe(true);
    expect(checkDraft(t, { start: "", end: "2026-12-03" }).ok).toBe(true);
  });

  it("refuses an end before the start, calmly", () => {
    const r = checkDraft(task(null, null), { start: "2026-12-05", end: "2026-12-03" });
    expect(r).toEqual({
      ok: false,
      message: "The end comes before the start. Pick an end on or after 5 Dec.",
    });
  });

  it("refuses text that is not a calendar day", () => {
    const r = checkDraft(task(null, null), { start: "2026-02-30", end: "" });
    expect(r).toEqual({ ok: false, message: "That start isn't a calendar day." });
    const e = checkDraft(task(null, null), { start: "", end: "soon" });
    expect(e).toEqual({ ok: false, message: "That end isn't a calendar day." });
  });

  it("trims spaces", () => {
    expect(checkDraft(task(null, null), { start: " 2026-12-03 ", end: " " })).toMatchObject({
      ok: true,
      start: "2026-12-03",
      end: null,
    });
  });
});

describe("describeDates", () => {
  it("reads like the board does", () => {
    expect(describeDates("2026-12-03", "2026-12-05")).toBe("3 Dec → 5 Dec");
    expect(describeDates("2026-12-03", "2026-12-03")).toBe("3 Dec");
    expect(describeDates("2026-12-03", null)).toBe("from 3 Dec");
    expect(describeDates(null, "2026-12-05")).toBe("until 5 Dec");
    expect(describeDates(null, null)).toBe("no dates");
  });
});

describe("writeSummary", () => {
  it("names the task and its new dates", () => {
    expect(writeSummary("Gallery", "2026-12-03", "2026-12-05")).toBe("“Gallery”: 3 Dec → 5 Dec.");
    expect(writeSummary("Gallery", null, null)).toBe("“Gallery”: dates removed.");
  });
});

describe("refusal", () => {
  it("a changed or missing note asks for a reload", () => {
    expect(refusal("changed", "server words", "Gallery")).toEqual({
      message: "“Gallery” changed in the vault since the page read it. Reloaded: try again.",
      reload: true,
    });
    expect(refusal("not-found", undefined, "Gallery")).toEqual({
      message: "“Gallery” isn't in the vault any more (moved or renamed?). Reloaded.",
      reload: true,
    });
  });

  it("otherwise uses the server's calm sentence, or a plain fallback", () => {
    expect(refusal("busy", "The note is busy. Try again in a moment.", "Gallery")).toEqual({
      message: "The note is busy. Try again in a moment.",
      reload: false,
    });
    expect(refusal(undefined, undefined, "Gallery")).toEqual({
      message: "The dates of “Gallery” weren't saved. Nothing in the note changed.",
      reload: false,
    });
  });
});

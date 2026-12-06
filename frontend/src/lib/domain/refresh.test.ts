import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchVault, type WatchDeps } from "./refresh";

function deps(over: Partial<WatchDeps> = {}) {
  let shown: string | null = "a";
  const d = {
    getStamp: vi.fn(async () => "a"),
    known: () => shown,
    busy: () => false,
    visible: () => true,
    reload: vi.fn(async () => {
      shown = await d.getStamp();
    }),
    intervalMs: 5000,
    ...over,
  };
  return d;
}

describe("watchVault", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("does nothing while the stamp is the same", async () => {
    const d = deps();
    const w = watchVault(d);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(d.getStamp).toHaveBeenCalledTimes(3);
    expect(d.reload).not.toHaveBeenCalled();
    w.stop();
  });

  it("reloads once when the stamp changes", async () => {
    const d = deps({ getStamp: vi.fn(async () => "b") });
    const w = watchVault(d);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(d.reload).toHaveBeenCalledTimes(1);
    w.stop();
  });

  it("skips while hidden, loading, or before the first load", async () => {
    for (const over of [
      { visible: () => false },
      { busy: () => true },
      { known: () => null },
    ] as Partial<WatchDeps>[]) {
      const d = deps({ ...over, getStamp: vi.fn(async () => "b") });
      expect(await watchVault(d).check()).toBe(false);
      expect(d.getStamp).not.toHaveBeenCalled();
    }
  });

  it("checks right away when asked (back to the window)", async () => {
    const d = deps({ getStamp: vi.fn(async () => "b") });
    const w = watchVault(d);
    expect(await w.check()).toBe(true);
    expect(d.reload).toHaveBeenCalledTimes(1);
    w.stop();
  });

  it("stays quiet when the server is not reachable", async () => {
    const d = deps({ getStamp: vi.fn(async () => Promise.reject(new Error("down"))) });
    const w = watchVault(d);
    expect(await w.check()).toBe(false);
    expect(d.reload).not.toHaveBeenCalled();
    w.stop();
  });

  it("never runs two checks at once", async () => {
    let release: (s: string) => void = () => {};
    const d = deps({ getStamp: vi.fn(() => new Promise<string>((r) => (release = r))) });
    const w = watchVault(d);
    const first = w.check();
    expect(await w.check()).toBe(false);
    release("a");
    expect(await first).toBe(false);
    expect(d.getStamp).toHaveBeenCalledTimes(1);
    w.stop();
  });

  it("stops", async () => {
    const d = deps();
    watchVault(d).stop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(d.getStamp).not.toHaveBeenCalled();
  });
});

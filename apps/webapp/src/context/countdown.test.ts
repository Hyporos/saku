import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCountdown } from "./countdown";

describe("createCountdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fires once after its time", () => {
    const done = vi.fn();
    createCountdown(4000, done);
    vi.advanceTimersByTime(3999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("holds while paused and carries on with the time that was left", () => {
    const done = vi.fn();
    const c = createCountdown(4000, done);
    vi.advanceTimersByTime(1000);
    c.pause();
    vi.advanceTimersByTime(10000);
    expect(done).not.toHaveBeenCalled();
    c.resume();
    vi.advanceTimersByTime(2999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("ignores a second pause or resume", () => {
    const done = vi.fn();
    const c = createCountdown(1000, done);
    c.resume();
    vi.advanceTimersByTime(500);
    c.pause();
    c.pause();
    c.resume();
    c.resume();
    vi.advanceTimersByTime(500);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("never fires once cancelled", () => {
    const done = vi.fn();
    const c = createCountdown(1000, done);
    c.cancel();
    c.resume();
    vi.advanceTimersByTime(5000);
    expect(done).not.toHaveBeenCalled();
  });
});

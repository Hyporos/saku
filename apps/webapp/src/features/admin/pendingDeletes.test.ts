import { describe, expect, it, vi } from "vitest";
import { createPendingDeletes, UNDO_MS } from "./pendingDeletes";

const timers = { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };

const setup = () => {
  const seen: string[][] = [];
  const queue = createPendingDeletes((hidden) => seen.push([...hidden].sort()), timers);
  return { queue, seen, last: () => seen[seen.length - 1] };
};

describe("pending deletes", () => {
  it("hides the rows at once and sends nothing before the toast ends", async () => {
    vi.useFakeTimers();
    const { queue, last } = setup();
    const run = vi.fn().mockResolvedValue(undefined);
    queue.add({ keys: ["a", "b"], run, onFail: vi.fn() });
    expect(last()).toEqual(["a", "b"]);
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledWith(false);
    expect(last()).toEqual([]);
    vi.useRealTimers();
  });

  it("keeps the rows hidden while the delete runs", async () => {
    vi.useFakeTimers();
    const { queue } = setup();
    let finish = () => {};
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const id = queue.add({ keys: ["a"], run, onFail: vi.fn() });
    const done = queue.commit(id);
    expect([...queue.hidden()]).toEqual(["a"]);
    expect(queue.undo(id)).toBe(false);
    finish();
    await done;
    expect(queue.hidden().size).toBe(0);
    vi.useRealTimers();
  });

  it("undo brings the rows back and never sends the delete", async () => {
    vi.useFakeTimers();
    const { queue, last } = setup();
    const run = vi.fn().mockResolvedValue(undefined);
    const id = queue.add({ keys: ["a"], run, onFail: vi.fn() });
    expect(queue.undo(id)).toBe(true);
    expect(last()).toEqual([]);
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(run).not.toHaveBeenCalled();
    expect(queue.undo(id)).toBe(false);
    vi.useRealTimers();
  });

  it("a failed delete brings its rows back and says so", async () => {
    const { queue } = setup();
    const onFail = vi.fn();
    const id = queue.add({ keys: ["a"], run: () => Promise.reject(new Error("500")), onFail });
    await queue.commit(id);
    expect(onFail).toHaveBeenCalledOnce();
    expect(queue.hidden().size).toBe(0);
  });

  it("sends every waiting delete at once when the page is left, and each only once", async () => {
    vi.useFakeTimers();
    const { queue } = setup();
    const first = vi.fn().mockResolvedValue(undefined);
    const second = vi.fn().mockResolvedValue(undefined);
    queue.add({ keys: ["a"], run: first, onFail: vi.fn() });
    queue.add({ keys: ["b"], run: second, onFail: vi.fn() });
    await queue.flush(true);
    expect(first).toHaveBeenCalledWith(true);
    expect(second).toHaveBeenCalledWith(true);
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("two deletes keep their own countdowns", async () => {
    vi.useFakeTimers();
    const { queue } = setup();
    const first = vi.fn().mockResolvedValue(undefined);
    const second = vi.fn().mockResolvedValue(undefined);
    queue.add({ keys: ["a"], run: first, onFail: vi.fn() });
    await vi.advanceTimersByTimeAsync(3000);
    const id = queue.add({ keys: ["b"], run: second, onFail: vi.fn() });
    await vi.advanceTimersByTimeAsync(3000);
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
    expect([...queue.hidden()]).toEqual(["b"]);
    queue.undo(id);
    vi.useRealTimers();
  });
});

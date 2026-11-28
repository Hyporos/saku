import { describe, expect, it, vi } from "vitest";
import { createPendingDeletes, scoreKey, scoreWeek, UNDO_MS } from "./pendingDeletes";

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

  it("a score with an id is hidden by its id, so one added again for the same week shows", () => {
    expect(scoreKey("Alpha", "2026-11-25", "a1")).not.toBe(scoreKey("Alpha", "2026-11-25", "b2"));
    expect(scoreKey("Alpha", "2026-11-25", "a1")).not.toBe(scoreKey("Alpha", "2026-11-25"));
    expect(scoreKey("Alpha", "2026-11-25")).toBe(scoreKey("Alpha", "2026-11-25"));
  });

  it("a write for a held week sends that delete first and waits for it; other deletes keep waiting", async () => {
    vi.useFakeTimers();
    const { queue } = setup();
    const order: string[] = [];
    let finish = () => {};
    const held = vi.fn(() => new Promise<void>((resolve) => (finish = () => { order.push("deleted"); resolve(); })));
    const byId = vi.fn().mockResolvedValue(undefined);
    queue.add({ keys: ["a"], weeks: [scoreWeek("Alpha", "2026-11-25")], run: held, onFail: vi.fn() });
    queue.add({ keys: ["b"], run: byId, onFail: vi.fn() });
    const flushed = queue.flushWeeks([scoreWeek("alpha", "2026-11-25")]).then(() => order.push("write"));
    expect(held).toHaveBeenCalledWith(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual([]);
    finish();
    await flushed;
    expect(order).toEqual(["deleted", "write"]);
    expect(byId).not.toHaveBeenCalled();
    expect([...queue.hidden()]).toEqual(["b"]);
    vi.useRealTimers();
  });

  it("a write also waits for a held delete that is already running, and a week no delete holds goes at once", async () => {
    const { queue } = setup();
    let finish = () => {};
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const id = queue.add({ keys: ["a"], weeks: [scoreWeek("Alpha", "2026-11-25")], run, onFail: vi.fn() });
    const running = queue.commit(id);
    let waited = false;
    const flushed = queue.flushWeeks((w) => w.endsWith("|2026-11-25")).then(() => (waited = true));
    await Promise.resolve();
    expect(waited).toBe(false);
    finish();
    await Promise.all([running, flushed]);
    expect(run).toHaveBeenCalledOnce();
    await expect(queue.flushWeeks([scoreWeek("Beta", "2026-11-25")])).resolves.toEqual([]);
  });
});

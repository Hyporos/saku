import { afterEach, describe, expect, it, vi } from "vitest";
import { exitDelay } from "./usePresence";
import { DURATION, UNMOUNT_SLACK_MS } from "../lib/tokens";

const withReducedMotion = (reduce: boolean) =>
  vi.stubGlobal("window", { matchMedia: (q: string) => ({ matches: reduce && q.includes("reduce") }) });

describe("exitDelay", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("waits for the transition plus a frame", () => {
    withReducedMotion(false);
    expect(exitDelay("dialog")).toBe(DURATION.dialog + UNMOUNT_SLACK_MS);
    expect(exitDelay("panel")).toBe(DURATION.panel + UNMOUNT_SLACK_MS);
  });

  it("does not wait when motion is reduced", () => {
    withReducedMotion(true);
    expect(exitDelay("panel")).toBe(0);
  });
});

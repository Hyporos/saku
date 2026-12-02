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

  it("waits as long when motion is reduced, where the same transition runs as a fade", () => {
    withReducedMotion(true);
    expect(exitDelay("panel")).toBe(DURATION.panel + UNMOUNT_SLACK_MS);
    expect(exitDelay("message")).toBe(DURATION.message + UNMOUNT_SLACK_MS);
  });
});

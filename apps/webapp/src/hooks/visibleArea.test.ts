import { describe, expect, it } from "vitest";
import { visibleArea } from "./visibleArea";

describe("visibleArea", () => {
  it("leaves the frame on the whole window when nothing covers it", () => {
    expect(visibleArea({ offsetTop: 0, height: 844 }, 844)).toBeNull();
    expect(visibleArea(null, 844)).toBeNull();
  });

  it("shrinks the frame to the part above the keyboard", () => {
    expect(visibleArea({ offsetTop: 0, height: 480.4 }, 844)).toEqual({ top: 0, height: 480 });
  });

  it("follows the visible part when the page was pushed up to show a field", () => {
    expect(visibleArea({ offsetTop: 120, height: 420 }, 844)).toEqual({ top: 120, height: 420 });
  });
});

import { describe, expect, it } from "vitest";
import { menuKeyAction } from "./menuKeys";

describe("menuKeyAction", () => {
  it("moves down and wraps to the first item", () => {
    expect(menuKeyAction("ArrowDown", -1, 3)).toEqual({ action: "focus", index: 0 });
    expect(menuKeyAction("ArrowDown", 1, 3)).toEqual({ action: "focus", index: 2 });
    expect(menuKeyAction("ArrowDown", 2, 3)).toEqual({ action: "focus", index: 0 });
  });

  it("moves up and wraps to the last item", () => {
    expect(menuKeyAction("ArrowUp", -1, 3)).toEqual({ action: "focus", index: 2 });
    expect(menuKeyAction("ArrowUp", 0, 3)).toEqual({ action: "focus", index: 2 });
  });

  it("jumps with Home and End", () => {
    expect(menuKeyAction("Home", 2, 3)).toEqual({ action: "focus", index: 0 });
    expect(menuKeyAction("End", 0, 3)).toEqual({ action: "focus", index: 2 });
  });

  it("closes on Escape, even with no items", () => {
    expect(menuKeyAction("Escape", 0, 0)).toEqual({ action: "close" });
  });

  it("ignores other keys and empty menus", () => {
    expect(menuKeyAction("a", 0, 3)).toBeNull();
    expect(menuKeyAction("ArrowDown", -1, 0)).toBeNull();
  });
});

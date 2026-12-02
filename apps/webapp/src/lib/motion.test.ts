import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { rise, sheet, slide } from "./motion";
import { IconCheck, IconDiscord } from "../components/icons";
import { ICON_SIZE, ICON_STROKE } from "./tokens";

describe("slide", () => {
  it("slides a hidden side panel off its own edge", () => {
    expect(slide(false, "right")).toContain("translate-x-full");
    expect(slide(false, "left")).toContain("-translate-x-full");
    expect(slide(true, "right")).toContain("translate-x-0");
  });

  it("with Reduce motion, fades the hidden panel in place and keeps it out of reach", () => {
    const hidden = slide(false, "right");
    expect(hidden).toContain("motion-reduce:translate-x-0");
    expect(hidden).toContain("motion-reduce:opacity-0");
    expect(hidden).toContain("motion-reduce:invisible");
  });
});

describe("rise and sheet", () => {
  it("raise a hidden bottom sheet from below the bottom edge, and drop the transform once open", () => {
    expect(rise(false)).toContain("translate-y-full");
    expect(rise(true)).toContain("transform-none");
    expect(sheet(true)).toContain("transform-none");
  });

  it("make a dialog a rising sheet on a phone and a fading card on a computer", () => {
    const hidden = sheet(false);
    expect(hidden).toContain("max-md:translate-y-full");
    expect(hidden).toContain("md:opacity-0");
    expect(hidden).toContain("md:duration-dialog");
  });

  it("with Reduce motion, fade the hidden sheet in place", () => {
    expect(rise(false)).toContain("motion-reduce:translate-y-0");
    expect(rise(false)).toContain("motion-reduce:opacity-0");
    expect(sheet(false)).toContain("max-md:motion-reduce:translate-y-0");
    expect(sheet(false)).toContain("max-md:motion-reduce:opacity-0");
  });
});

describe("icons", () => {
  it("draw at the one line weight and take their size from the role", () => {
    const svg = renderToStaticMarkup(createElement(IconCheck, { size: "row" }));
    expect(svg).toContain(`stroke-width="${ICON_STROKE}"`);
    expect(svg).toContain(`width="${ICON_SIZE.row}"`);
  });

  it("default to the size used inside buttons", () => {
    expect(renderToStaticMarkup(createElement(IconCheck))).toContain(`width="${ICON_SIZE.button}"`);
  });

  it("keep Discord's mark filled", () => {
    expect(renderToStaticMarkup(createElement(IconDiscord))).not.toContain(`stroke-width="${ICON_STROKE}"`);
  });
});

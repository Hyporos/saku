import { useEffect, useState } from "react";
import { visibleArea, type VisibleBox } from "./visibleArea";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const PHONE = "(max-width: 767.98px)";

/** While `active` on a phone, the visible part of the page (it shrinks when the keyboard opens). */
export function useVisibleArea(active: boolean): VisibleBox | null {
  const [box, setBox] = useState<VisibleBox | null>(null);

  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    const update = () =>
      setBox(window.matchMedia(PHONE).matches ? visibleArea(view, window.innerHeight) : null);
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
      setBox(null);
    };
  }, [active]);

  return box;
}

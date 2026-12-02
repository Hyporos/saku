// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export interface VisibleBox {
  top: number;
  height: number;
}

/**
 * Where a bottom sheet's frame goes so the phone's keyboard never covers it: the part of the page that is
 * visible (the visual viewport), or nothing when that is the whole window, so the frame keeps `inset-0`.
 */
export function visibleArea(view: { offsetTop: number; height: number } | null, windowHeight: number): VisibleBox | null {
  if (!view) return null;
  const top = Math.max(0, Math.round(view.offsetTop));
  const height = Math.round(view.height);
  if (top === 0 && Math.abs(height - windowHeight) < 1) return null;
  return { top, height };
}

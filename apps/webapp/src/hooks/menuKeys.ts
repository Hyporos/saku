// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type MenuKeyResult = { action: "focus"; index: number } | { action: "close" } | null;

/**
 * What a key does in an open menu of `count` items, with focus on item `current` (-1 when focus
 * is outside the menu). Arrows move and wrap round, Home and End jump, Escape closes.
 */
export const menuKeyAction = (key: string, current: number, count: number): MenuKeyResult => {
  if (key === "Escape") return { action: "close" };
  if (count === 0) return null;
  if (key === "ArrowDown") return { action: "focus", index: current < 0 ? 0 : (current + 1) % count };
  if (key === "ArrowUp") return { action: "focus", index: current < 0 ? count - 1 : (current - 1 + count) % count };
  if (key === "Home") return { action: "focus", index: 0 };
  if (key === "End") return { action: "focus", index: count - 1 };
  return null;
};

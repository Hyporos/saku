/** Returns the culvert week date (Wednesday UTC) at the given offset (0 = this week, -1 = last week, etc.).
 *  The bot identifies each culvert week by the Wednesday before Thursday's reset. */
export function getCulvertWednesday(weekOffset = 0): string {
  const now = new Date();
  const daysSinceThursday = (now.getUTCDay() + 7 - 4) % 7;
  // Most recent Thursday (culvert week boundary)
  const thursdayMs = Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceThursday
  );
  // The week date is the Wednesday immediately before that Thursday
  return new Date(thursdayMs - 24 * 60 * 60 * 1000 + weekOffset * 7 * 24 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);
}

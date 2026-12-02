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

/** A stored YYYY-MM-DD week as people say it (decision 53): "Nov 25", with the year only when it is not
 *  this year ("Dec 31, 2025"). Always in UTC, so it never shows a day early. */
export function formatWeek(date: string, now = new Date()): string {
  const d = new Date(date);
  const sameYear = d.getUTCFullYear() === now.getUTCFullYear();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

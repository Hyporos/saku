// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// What the member dashboard shows from one character's culvert scores. A score of 0 is a missed week.

export interface WeekScore {
  date: string;
  score: number;
}

export type ScoreTrend = "uptrend" | "downtrend" | "invalid";

/** Oldest week first, whatever order the bot sent them in. */
export const byWeek = (scores: WeekScore[]): WeekScore[] =>
  [...scores].sort((a, b) => a.date.localeCompare(b.date));

/** The score for the given week, or null when that week has none yet. */
export const scoreForWeek = (scores: WeekScore[], week: string): number | null =>
  scores.find((s) => s.date === week)?.score ?? null;

/** The highest score, or null with no scores at all. */
export const personalBest = (scores: WeekScore[]): number | null =>
  scores.length ? Math.max(...scores.map((s) => s.score)) : null;

export const lifetimeScore = (scores: WeekScore[]): number => scores.reduce((sum, s) => sum + s.score, 0);

/** Weeks with a score above 0 out of every week on record; null with no weeks. */
export const participation = (scores: WeekScore[]): { played: number; total: number; percent: number } | null => {
  if (!scores.length) return null;
  const played = scores.filter((s) => s.score > 0).length;
  return { played, total: scores.length, percent: Math.round((played / scores.length) * 100) };
};

/** Each week against the one before it (scores oldest first). The first week counts as up. */
export const trend = (scores: WeekScore[], index: number): ScoreTrend => {
  if (scores[index].score === 0) return "invalid";
  return index === 0 || scores[index].score > scores[index - 1].score ? "uptrend" : "downtrend";
};

/** A stored YYYY-MM-DD week as "Nov 25, 2026", in UTC so it never shows a day early. */
export const formatWeek = (date: string): string =>
  new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** A stored YYYY-MM-DD week as "11/25" for the graph's axis, in UTC. */
export const formatWeekShort = (date: string): string =>
  new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", timeZone: "UTC" });

/**
 * Streaks, badges and revision scheduling for Quran memorisation. Pure
 * functions over ISO dates (YYYY-MM-DD) so they are easy to test.
 */

const DAY = 24 * 60 * 60 * 1000;

function toDay(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY);
}

export function isoDay(n: number): string {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

/**
 * Current streak: consecutive practice days ending today, or ending yesterday
 * (today isn't over yet, so a streak is not lost until a whole day is
 * missed). Longest: the best run ever.
 */
export function practiceStreaks(days: string[], today: string): { current: number; longest: number } {
  const set = new Set(days.map(toDay));
  const sorted = [...set].sort((a, b) => a - b);

  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of sorted) {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  const t = toDay(today);
  let cursor = set.has(t) ? t : set.has(t - 1) ? t - 1 : null;
  let current = 0;
  while (cursor !== null && set.has(cursor)) {
    current++;
    cursor--;
  }
  return { current, longest };
}

export type BadgeKey =
  | "firstPage"
  | "pages5"
  | "pages10"
  | "juz1"
  | "juz5"
  | "juz10"
  | "hafiz"
  | "streak7"
  | "streak30"
  | "streak100";

/** Pages per juz in the standard 604-page mushaf (approximately). */
export const PAGES_PER_JUZ = 20;

const PAGE_BADGES: [number, BadgeKey][] = [
  [1, "firstPage"],
  [5, "pages5"],
  [10, "pages10"],
  [PAGES_PER_JUZ, "juz1"],
  [5 * PAGES_PER_JUZ, "juz5"],
  [10 * PAGES_PER_JUZ, "juz10"],
  [604, "hafiz"],
];
const STREAK_BADGES: [number, BadgeKey][] = [
  [7, "streak7"],
  [30, "streak30"],
  [100, "streak100"],
];

/** Earned badges, in the order they are earned. */
export function earnedBadges(pagesMemorized: number, longestStreak: number): BadgeKey[] {
  const pageBadges = PAGE_BADGES.filter(([n]) => pagesMemorized >= n).map(([, k]) => k);
  const streakBadges = STREAK_BADGES.filter(([n]) => longestStreak >= n).map(([, k]) => k);
  return [...pageBadges, ...streakBadges];
}

/** Days until the next review after `reviewCount` successful reviews. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];

export function nextReviewOn(reviewCount: number, today: string): string {
  const interval = REVIEW_INTERVALS[Math.min(reviewCount, REVIEW_INTERVALS.length - 1)];
  return isoDay(toDay(today) + interval);
}

/**
 * Today's slice of memorised pages to revise: the memorised pages are cycled
 * through `perDay` at a time, so everything comes round regularly.
 */
export function revisionPages(pagesMemorized: number, today: string, perDay = 5): { from: number; to: number } | null {
  if (pagesMemorized <= 0) return null;
  const slices = Math.ceil(pagesMemorized / perDay);
  const slice = toDay(today) % slices;
  const from = slice * perDay + 1;
  return { from, to: Math.min(pagesMemorized, from + perDay - 1) };
}

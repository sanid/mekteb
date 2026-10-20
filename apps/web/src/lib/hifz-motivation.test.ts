import { describe, expect, it } from "vitest";

import { earnedBadges, nextReviewOn, practiceStreaks, revisionPages } from "./hifz-motivation";

describe("practiceStreaks", () => {
  it("counts a streak ending today or yesterday", () => {
    const days = ["2026-10-17", "2026-10-18", "2026-10-19"];
    expect(practiceStreaks(days, "2026-10-19").current).toBe(3);
    expect(practiceStreaks(days, "2026-10-20").current).toBe(3);
    expect(practiceStreaks(days, "2026-10-21").current).toBe(0);
  });

  it("tracks the longest run and ignores duplicates", () => {
    const days = ["2026-01-01", "2026-01-02", "2026-01-02", "2026-01-03", "2026-02-10", "2026-02-11"];
    expect(practiceStreaks(days, "2026-02-11")).toEqual({ current: 2, longest: 3 });
  });

  it("handles month boundaries", () => {
    expect(practiceStreaks(["2026-02-28", "2026-03-01"], "2026-03-01").current).toBe(2);
  });

  it("is zero without practice", () => {
    expect(practiceStreaks([], "2026-10-20")).toEqual({ current: 0, longest: 0 });
  });
});

describe("earnedBadges", () => {
  it("awards page and streak milestones", () => {
    expect(earnedBadges(0, 0)).toEqual([]);
    expect(earnedBadges(12, 8)).toEqual(["firstPage", "pages5", "pages10", "streak7"]);
    expect(earnedBadges(604, 100)).toContain("hafiz");
    expect(earnedBadges(604, 100)).toContain("streak100");
  });
});

describe("nextReviewOn", () => {
  it("spaces reviews out and caps the interval", () => {
    expect(nextReviewOn(0, "2026-10-20")).toBe("2026-10-21");
    expect(nextReviewOn(2, "2026-10-20")).toBe("2026-10-27");
    expect(nextReviewOn(99, "2026-10-20")).toBe("2026-12-19");
  });
});

describe("revisionPages", () => {
  it("cycles through memorised pages", () => {
    expect(revisionPages(0, "2026-10-20")).toBeNull();
    const slices = new Set<string>();
    for (let d = 0; d < 4; d++) {
      const r = revisionPages(12, `2026-10-2${d}`)!;
      expect(r.from).toBeGreaterThanOrEqual(1);
      expect(r.to).toBeLessThanOrEqual(12);
      slices.add(`${r.from}-${r.to}`);
    }
    expect(slices).toEqual(new Set(["1-5", "6-10", "11-12"]));
  });
});

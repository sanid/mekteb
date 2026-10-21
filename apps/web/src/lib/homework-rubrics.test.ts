import { describe, expect, it } from "vitest";

import { normaliseRubric, normaliseScores, parseRubricLines } from "./homework-rubrics";

describe("rubric criteria", () => {
  it("trims, drops blanks and caps at 8 criteria of 60 characters", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Criterion ${i}`);
    expect(normaliseRubric(many)).toHaveLength(8);
    expect(normaliseRubric(["  Tajwid  ", "", "   "])).toEqual(["Tajwid"]);
    expect(normaliseRubric(["x".repeat(80)])[0]).toHaveLength(60);
  });

  it("reads one criterion per line", () => {
    expect(parseRubricLines("Fluency\n\nTajwid\n")).toEqual(["Fluency", "Tajwid"]);
  });
});

describe("normaliseScores", () => {
  it("gives exactly one 1–3 score per criterion", () => {
    expect(normaliseScores([3, 2], 3)).toEqual([3, 2, 1]);
    expect(normaliseScores([5, 0, -2, 2.7], 4)).toEqual([3, 1, 1, 2]);
    expect(normaliseScores(["2", null, "abc"], 3)).toEqual([2, 1, 1]);
  });
});

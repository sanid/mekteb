import { describe, expect, it } from "vitest";

import { linkInForce } from "./teacher-links";

describe("linkInForce", () => {
  const sub = { substitute_from: "2026-10-10", substitute_until: "2026-10-20" };

  it("always admits a regular link", () => {
    expect(linkInForce({ substitute_from: null, substitute_until: null }, "2030-01-01")).toBe(true);
  });

  it("admits a substitution only within its range, inclusive", () => {
    expect(linkInForce(sub, "2026-10-09")).toBe(false);
    expect(linkInForce(sub, "2026-10-10")).toBe(true);
    expect(linkInForce(sub, "2026-10-20")).toBe(true);
    expect(linkInForce(sub, "2026-10-21")).toBe(false);
  });

  it("rejects a missing link", () => {
    expect(linkInForce(null)).toBe(false);
  });
});

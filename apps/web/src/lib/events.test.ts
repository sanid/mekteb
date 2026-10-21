import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ writeAuditLog: vi.fn() }));

import { normaliseRsvp } from "./events";

describe("normaliseRsvp", () => {
  it("rejects an unknown response", () => {
    expect(normaliseRsvp({ response: "perhaps" })).toBeNull();
  });

  it("clamps guests to 0–20 and drops them when declining", () => {
    expect(normaliseRsvp({ response: "yes", guests: 50 })?.guests).toBe(20);
    expect(normaliseRsvp({ response: "maybe", guests: -3 })?.guests).toBe(0);
    expect(normaliseRsvp({ response: "no", guests: 4 })?.guests).toBe(0);
  });

  it("trims the note and caps it at 300 characters", () => {
    expect(normaliseRsvp({ response: "yes", note: "   " })?.note).toBeNull();
    expect(normaliseRsvp({ response: "yes", note: "y".repeat(400) })?.note).toHaveLength(300);
  });
});

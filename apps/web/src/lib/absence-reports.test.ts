import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ writeAuditLog: vi.fn() }));

import { reportAbsenceCore } from "./absence-reports";

/** A client that fails the test if the date checks let a bad report through. */
const untouchable = new Proxy({}, {
  get() {
    throw new Error("database should not be reached");
  },
}) as never;

const ctx = { userId: "u", mosqueId: "m", parentProfileId: "p" };
const today = "2026-10-20";

describe("reportAbsenceCore date rules", () => {
  it("needs ISO dates", async () => {
    expect(await reportAbsenceCore(untouchable, ctx, "s", { startDate: "20.10.2026" }, today)).toEqual({ ok: false, code: "date_required" });
  });

  it("rejects an end before the start, a range over 60 days and a start over 7 days back", async () => {
    const bad = { ok: false, code: "absence_dates_invalid" };
    expect(await reportAbsenceCore(untouchable, ctx, "s", { startDate: "2026-10-22", endDate: "2026-10-21" }, today)).toEqual(bad);
    expect(await reportAbsenceCore(untouchable, ctx, "s", { startDate: "2026-10-20", endDate: "2026-12-20" }, today)).toEqual(bad);
    expect(await reportAbsenceCore(untouchable, ctx, "s", { startDate: "2026-10-12" }, today)).toEqual(bad);
  });
});

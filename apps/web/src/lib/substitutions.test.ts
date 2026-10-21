import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ writeAuditLog: vi.fn() }));

import { handOverGroupCore } from "./substitutions";

const untouchable = new Proxy({}, {
  get() {
    throw new Error("database should not be reached");
  },
}) as never;

const ctx = { userId: "u", mosqueId: "m", teacherProfileId: "me" };

describe("handOverGroupCore input rules", () => {
  it("needs a colleague", async () => {
    expect(await handOverGroupCore(untouchable, ctx, "g", { substituteId: "", from: "2026-10-01", until: "2026-10-02", note: null }))
      .toEqual({ ok: false, code: "no_teacher_selected" });
  });

  it("needs a valid, forward date range", async () => {
    expect(await handOverGroupCore(untouchable, ctx, "g", { substituteId: "t", from: "2026-10-05", until: "2026-10-01", note: null }))
      .toEqual({ ok: false, code: "substitute_dates_invalid" });
    expect(await handOverGroupCore(untouchable, ctx, "g", { substituteId: "t", from: "soon", until: "2026-10-01", note: null }))
      .toEqual({ ok: false, code: "substitute_dates_invalid" });
  });

  it("cannot hand the group to yourself", async () => {
    expect(await handOverGroupCore(untouchable, ctx, "g", { substituteId: "me", from: "2026-10-01", until: "2026-10-02", note: null }))
      .toEqual({ ok: false, code: "not_allowed" });
  });
});

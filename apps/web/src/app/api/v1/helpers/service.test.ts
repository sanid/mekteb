import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/logger", () => ({ log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { fail, failDb, succeed } from "@/lib/service-result";

import { serviceResponse } from "./service";

async function body(res: Response) {
  return { status: res.status, json: await res.json() };
}

describe("serviceResponse", () => {
  it("wraps success in the envelope", async () => {
    expect(await body(serviceResponse(succeed({ id: "x" }), { status: 201 }))).toEqual({ status: 201, json: { ok: true, data: { id: "x" } } });
    expect(await body(serviceResponse(succeed()))).toEqual({ status: 200, json: { ok: true, data: null } });
  });

  it("reports catalogue codes in English with a fitting status", async () => {
    const forbidden = await body(serviceResponse(fail("not_authorised_for_group")));
    expect(forbidden.status).toBe(403);
    expect(forbidden.json).toMatchObject({ ok: false, code: "not_authorised_for_group", error: "You are not authorised for this group." });
    expect((await body(serviceResponse(fail("homework_not_found")))).status).toBe(404);
    expect((await body(serviceResponse(fail("absence_dates_invalid")))).status).toBe(400);
  });

  it("keeps the established student-limit contract", async () => {
    expect((await body(serviceResponse(fail("student_limit_reached")))).json).toMatchObject({
      code: "student_limit_reached",
      error: "The student limit for your plan has been reached.",
    });
  });

  it("sanitises database errors", async () => {
    const res = await body(serviceResponse(failDb('new row violates row-level security policy for table "x"')));
    expect(res.json).toMatchObject({ ok: false, error: "Permission denied." });
  });
});

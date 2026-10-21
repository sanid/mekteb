import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiParent } from "@/app/api/v1/helpers/api-auth";
import { ok, unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { listAbsenceReports, reportAbsenceCore } from "@/lib/absence-reports";

type Params = { params: Promise<{ id: string }> };

/** The child's absence reports, newest first. RLS limits rows to linked parents. */
export async function GET(request: NextRequest, { params }: Params) {
  const ctx = await requireApiParent(request);
  if (!ctx) return unauthorized();
  const { id: studentId } = await params;
  return ok(await listAbsenceReports(createSupabaseForUser(request), studentId));
}

const postSchema = z.object({
  start_date: z.string().trim().default(""),
  end_date: z.string().trim().nullable().optional(),
  reason: z.string().nullable().optional(),
});

/**
 * Reports the child absent for a date range (at most 60 days, starting no
 * more than 7 days ago). The child's teachers are notified and see it while
 * taking attendance.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await requireApiParent(request);
  if (!ctx) return unauthorized();
  const { id: studentId } = await params;

  const parsed = await parseJson(request, postSchema);
  if (!parsed.ok) return parsed.response;

  return serviceResponse(
    await reportAbsenceCore(createSupabaseForUser(request), ctx, studentId, {
      startDate: parsed.data.start_date,
      endDate: parsed.data.end_date,
      reason: parsed.data.reason,
    }),
    { status: 201 },
  );
}

import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiParent } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { withdrawAbsenceCore } from "@/lib/absence-reports";

/** Withdraws one of the parent's own reports that has not ended yet. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; reportId: string }> },
) {
  const ctx = await requireApiParent(request);
  if (!ctx) return unauthorized();
  const { id: studentId, reportId } = await params;
  return serviceResponse(await withdrawAbsenceCore(createSupabaseForUser(request), ctx, studentId, reportId));
}

import { NextRequest } from "next/server";
import { z } from "zod";

import { serviceResponse } from "@/app/api/v1/helpers/service";
import { requireGroupStaff } from "@/app/api/v1/helpers/teacher-group";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { scoreHomeworkCore } from "@/lib/homework-rubrics";

const putSchema = z.object({
  /** One 1–3 score per rubric criterion, in rubric order. */
  scores: z.array(z.number()).max(20),
  comment: z.string().nullable().optional(),
});

/** Scores one student's homework against its rubric (replaces any earlier score). */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; homeworkId: string; studentId: string }> },
) {
  const { id: groupId, homeworkId, studentId } = await params;
  const guard = await requireGroupStaff(request, groupId);
  if (!guard.ok) return guard.response;

  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;

  return serviceResponse(
    await scoreHomeworkCore(guard.ctx.supabase, guard.ctx, groupId, homeworkId, studentId, parsed.data),
  );
}

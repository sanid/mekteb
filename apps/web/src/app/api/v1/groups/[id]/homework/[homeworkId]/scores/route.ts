import { NextRequest } from "next/server";

import { dbErr, ok } from "@/app/api/v1/helpers/response";
import { requireGroupStaff } from "@/app/api/v1/helpers/teacher-group";

/** Rubric scores given so far for this homework, one row per scored student. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; homeworkId: string }> },
) {
  const { id: groupId, homeworkId } = await params;
  const guard = await requireGroupStaff(request, groupId);
  if (!guard.ok) return guard.response;

  const { data, error } = await guard.ctx.supabase
    .from("homework_rubric_scores")
    .select("student_profile_id, scores, comment, updated_at")
    .eq("homework_id", homeworkId);
  if (error) return dbErr(error.message);
  return ok(data ?? []);
}

import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { notFound, ok, unauthorized } from "@/app/api/v1/helpers/response";
import { loadGroupCurriculum, serialiseCurriculum } from "@/lib/curriculum-progress";

/**
 * One student's curriculum progress (the single-row heatmap parents see),
 * for the student's first group. Readable by whoever may see the student —
 * the student, their parents, teachers and admins (RLS).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { id: studentId } = await params;
  const supabase = createSupabaseForUser(request);

  const { data: student } = await supabase
    .from("student_profiles")
    .select("id, mosque_id, full_name")
    .eq("id", studentId)
    .maybeSingle();
  if (!student) return notFound("Student not found");

  const { data: enrollment } = await supabase
    .from("group_enrollments")
    .select("group_id")
    .eq("student_profile_id", studentId)
    .eq("is_active", true)
    .order("enrolled_at")
    .limit(1)
    .maybeSingle();
  if (!enrollment) return ok(null);

  const topic = new URL(request.url).searchParams.get("topic");
  const grid = await loadGroupCurriculum(supabase, student.mosque_id, enrollment.group_id, [studentId], topic);
  return ok({ ...serialiseCurriculum(grid), groupId: enrollment.group_id });
}

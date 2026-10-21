import { NextRequest } from "next/server";

import { dbErr, ok } from "@/app/api/v1/helpers/response";
import { requireGroupStaff } from "@/app/api/v1/helpers/teacher-group";
import { loadGroupCurriculum, serialiseCurriculum } from "@/lib/curriculum-progress";

/**
 * The curriculum heatmap for a group: one topic's lessons × the group's
 * students. `?topic=` picks the topic; by default the one the group last
 * set lesson homework for.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: groupId } = await params;
  const guard = await requireGroupStaff(request, groupId);
  if (!guard.ok) return guard.response;
  const { supabase, mosqueId } = guard.ctx;

  const { data: enrollments, error } = await supabase
    .from("group_enrollments")
    .select("student_profile_id, student_profiles(full_name)")
    .eq("group_id", groupId)
    .eq("is_active", true);
  if (error) return dbErr(error.message);

  const students = (enrollments ?? [])
    .map((e) => ({
      id: e.student_profile_id,
      name: (e.student_profiles as { full_name: string } | null)?.full_name ?? "",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const topic = new URL(request.url).searchParams.get("topic");
  const grid = await loadGroupCurriculum(supabase, mosqueId, groupId, students.map((s) => s.id), topic);
  return ok({ ...serialiseCurriculum(grid), students });
}

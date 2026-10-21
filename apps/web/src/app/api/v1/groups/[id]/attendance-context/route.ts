import { NextRequest } from "next/server";

import { dbErr, ok } from "@/app/api/v1/helpers/response";
import { requireGroupStaff } from "@/app/api/v1/helpers/teacher-group";
import { reportedAbsencesOn } from "@/lib/absence-reports";
import { careFlagsFor } from "@/lib/care-info-data";

/**
 * What a teacher should know while taking the register for `date`
 * (default today): parent-reported absences (student id → reason) and
 * health flags (student id → allergies / medical notes).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: groupId } = await params;
  const guard = await requireGroupStaff(request, groupId);
  if (!guard.ok) return guard.response;
  const { supabase } = guard.ctx;

  const raw = new URL(request.url).searchParams.get("date") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : new Date().toISOString().slice(0, 10);

  const { data: enrollments, error } = await supabase
    .from("group_enrollments")
    .select("student_profile_id")
    .eq("group_id", groupId)
    .eq("is_active", true);
  if (error) return dbErr(error.message);
  const studentIds = (enrollments ?? []).map((e) => e.student_profile_id);

  const [reportedAbsences, careFlags] = await Promise.all([
    reportedAbsencesOn(supabase, studentIds, date),
    careFlagsFor(supabase, studentIds),
  ]);
  return ok({ date, reportedAbsences, careFlags });
}

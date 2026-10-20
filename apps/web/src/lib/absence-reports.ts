import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

/**
 * Parent absence reports covering `date` for the given students, as the
 * `reportedAbsences` map `AttendanceTaker` expects: student id → reason.
 */
export async function reportedAbsencesOn(
  supabase: SupabaseClient<Database>,
  studentIds: string[],
  date: string,
): Promise<Record<string, string | null>> {
  if (studentIds.length === 0) return {};
  const { data } = await supabase
    .from("absence_reports")
    .select("student_profile_id, reason")
    .in("student_profile_id", studentIds)
    .lte("start_date", date)
    .gte("end_date", date);
  const map: Record<string, string | null> = {};
  for (const r of data ?? []) map[r.student_profile_id] = map[r.student_profile_id] ?? r.reason;
  return map;
}

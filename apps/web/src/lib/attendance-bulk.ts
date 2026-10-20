import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

/**
 * Marks the given students present for a group's session on `date`, leaving
 * anyone who already has a status alone (`ignoreDuplicates`). Callers check
 * that the user may take attendance for the group first.
 */
export async function markPresentWhereUnset(
  supabase: SupabaseClient<Database>,
  ctx: { mosqueId: string; userId: string },
  groupId: string,
  date: string,
  studentIds: string[],
): Promise<{ error: string | null; count: number }> {
  const { data: session, error: sessionError } = await supabase
    .from("attendance_sessions")
    .upsert(
      { mosque_id: ctx.mosqueId, group_id: groupId, session_date: date, created_by: ctx.userId, updated_by: ctx.userId },
      { onConflict: "group_id,session_date" },
    )
    .select("id")
    .single();
  if (sessionError || !session) return { error: sessionError?.message ?? "session", count: 0 };

  const { data, error } = await supabase
    .from("attendance_records")
    .upsert(
      studentIds.map((id) => ({
        mosque_id: ctx.mosqueId,
        session_id: session.id,
        student_profile_id: id,
        status: "present" as const,
        created_by: ctx.userId,
        updated_by: ctx.userId,
      })),
      { onConflict: "session_id,student_profile_id", ignoreDuplicates: true },
    )
    .select("id");
  return { error: error?.message ?? null, count: data?.length ?? 0 };
}

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * True when the mosque's plan caps students and the cap is reached. Plain
 * module (not "use server") so services can call it; `checkStudentLimit`
 * wraps it with the translated message for server actions.
 */
export async function studentLimitReached(mosqueId: string): Promise<boolean> {
  const admin = createAdminClient();
  const [{ count }, { data: sub }] = await Promise.all([
    admin.from("student_profiles").select("id", { count: "exact", head: true }).eq("mosque_id", mosqueId),
    admin.from("mosque_subscriptions").select("plans(max_students)").eq("mosque_id", mosqueId).maybeSingle(),
  ]);
  const maxStudents = (sub?.plans as { max_students: number | null } | null)?.max_students ?? null;
  // null means unlimited (community plan)
  return maxStudents !== null && (count ?? 0) >= maxStudents;
}

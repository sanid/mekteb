"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { createClient } from "@/lib/supabase/server";

/**
 * Ticks a lesson off (or back on) for a student from the curriculum heatmap.
 * Teachers of the student's groups and admins may; RLS on
 * `lesson_completions` enforces that and that the lesson is the mosque's.
 */
export async function setLessonCompleted(
  studentId: string,
  lessonId: string,
  completed: boolean,
): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: student } = await supabase.from("student_profiles").select("mosque_id").eq("id", studentId).maybeSingle();
  if (!student) return await actionError("student_not_found");

  const { error } = completed
    ? await supabase.from("lesson_completions").upsert(
        { mosque_id: student.mosque_id, student_profile_id: studentId, lesson_id: lessonId, created_by: user.userId, updated_by: user.userId },
        { onConflict: "student_profile_id,lesson_id" },
      )
    : await supabase.from("lesson_completions").delete().eq("student_profile_id", studentId).eq("lesson_id", lessonId);
  if (error) return await dbActionErr(error.message, "setLessonCompleted");
  revalidatePath("/", "layout");
  return { ok: true };
}

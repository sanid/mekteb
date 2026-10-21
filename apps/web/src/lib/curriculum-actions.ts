"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { setLessonCompletedCore } from "@/lib/curriculum-progress";
import { serviceActionError } from "@/lib/service-action";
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
  const failure = await serviceActionError(
    await setLessonCompletedCore(await createClient(), user.userId, studentId, lessonId, completed),
    "setLessonCompleted",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

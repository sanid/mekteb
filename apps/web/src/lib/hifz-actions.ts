"use server";

import { revalidatePath } from "next/cache";

import { requireStudent } from "@/lib/auth";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { nextReviewOn } from "@/lib/hifz-motivation";
import { createClient } from "@/lib/supabase/server";

/** "I practised today" — idempotent, one entry per day. */
export async function logPracticeToday(): Promise<ActionResult> {
  const ctx = await requireStudent();
  const supabase = await createClient();
  const { error } = await supabase
    .from("quran_practice_log")
    .upsert(
      { mosque_id: ctx.mosqueId, student_profile_id: ctx.studentProfileId, source: "manual", created_by: ctx.userId },
      { onConflict: "student_profile_id,practiced_on", ignoreDuplicates: true },
    );
  if (error) return await dbActionErr(error.message, "logPracticeToday");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Marks a saved ayah as revised: schedules the next review and counts as practice. */
export async function markAyahRevised(savedAyahId: string): Promise<ActionResult> {
  const ctx = await requireStudent();
  const supabase = await createClient();
  const { data: ayah } = await supabase
    .from("quran_saved_ayahs")
    .select("review_count")
    .eq("id", savedAyahId)
    .maybeSingle();
  if (!ayah) return await actionError("not_allowed");

  const today = new Date().toISOString().slice(0, 10);
  const { error } = await supabase
    .from("quran_saved_ayahs")
    .update({ review_count: ayah.review_count + 1, next_review_on: nextReviewOn(ayah.review_count + 1, today) })
    .eq("id", savedAyahId);
  if (error) return await dbActionErr(error.message, "markAyahRevised");

  await supabase
    .from("quran_practice_log")
    .upsert(
      { mosque_id: ctx.mosqueId, student_profile_id: ctx.studentProfileId, source: "review", created_by: ctx.userId },
      { onConflict: "student_profile_id,practiced_on", ignoreDuplicates: true },
    );
  revalidatePath("/", "layout");
  return { ok: true };
}

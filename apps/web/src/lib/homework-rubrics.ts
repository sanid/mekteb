import type { SupabaseClient } from "@supabase/supabase-js";

import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

/**
 * Homework templates and rubric scoring, shared by the teacher portal and
 * `/api/v1`. Callers check that the teacher may act on the group first;
 * these functions shape the input and write under RLS.
 */

type Client = SupabaseClient<Database>;
type Ctx = { userId: string; mosqueId: string };

export const RUBRIC_MAX_CRITERIA = 8;
export const RUBRIC_MAX_LENGTH = 60;

/** At most 8 criteria of 60 characters each, blanks dropped. */
export function normaliseRubric(criteria: readonly string[]): string[] {
  return criteria
    .map((c) => c.trim().slice(0, RUBRIC_MAX_LENGTH))
    .filter(Boolean)
    .slice(0, RUBRIC_MAX_CRITERIA);
}

/** Rubric criteria from a textarea: one per line. */
export function parseRubricLines(raw: string): string[] {
  return normaliseRubric(raw.split("\n"));
}

/** Scores are 1–3, one per criterion; anything else is clamped. */
export function normaliseScores(raw: readonly unknown[], criteria: number): number[] {
  return Array.from({ length: criteria }, (_, i) => Math.min(3, Math.max(1, Math.trunc(Number(raw[i])) || 1)));
}

export type HomeworkTemplate = {
  id: string;
  title: string;
  body: string | null;
  lesson_id: string | null;
  rubric: string[];
  created_by: string | null;
};

export async function listHomeworkTemplates(supabase: Client, mosqueId: string): Promise<HomeworkTemplate[]> {
  const { data } = await supabase
    .from("homework_templates")
    .select("id, title, body, lesson_id, rubric, created_by")
    .eq("mosque_id", mosqueId)
    .order("title");
  return data ?? [];
}

export async function saveHomeworkAsTemplateCore(
  supabase: Client,
  ctx: Ctx,
  groupId: string,
  homeworkId: string,
): Promise<ServiceResult<{ id: string }>> {
  const { data: hw } = await supabase
    .from("homework_assignments")
    .select("title, body, lesson_id, rubric")
    .eq("id", homeworkId)
    .eq("group_id", groupId)
    .maybeSingle();
  if (!hw) return fail("homework_not_found");

  const { data, error } = await supabase
    .from("homework_templates")
    .insert({
      mosque_id: ctx.mosqueId,
      title: hw.title,
      body: hw.body,
      lesson_id: hw.lesson_id,
      rubric: hw.rubric,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error) return failDb(error.message);
  return succeed({ id: data.id });
}

/** RLS: only the author (or an admin) can delete. */
export async function deleteHomeworkTemplateCore(supabase: Client, templateId: string): Promise<ServiceResult> {
  const { data, error } = await supabase.from("homework_templates").delete().eq("id", templateId).select("id");
  if (error) return failDb(error.message);
  if (!data?.length) return fail("not_allowed");
  return succeed();
}

export async function scoreHomeworkCore(
  supabase: Client,
  ctx: Ctx,
  groupId: string,
  homeworkId: string,
  studentId: string,
  input: { scores: readonly unknown[]; comment?: string | null },
): Promise<ServiceResult> {
  const { data: hw } = await supabase
    .from("homework_assignments")
    .select("rubric")
    .eq("id", homeworkId)
    .eq("group_id", groupId)
    .maybeSingle();
  if (!hw || hw.rubric.length === 0) return fail("homework_not_found");

  const { error } = await supabase.from("homework_rubric_scores").upsert(
    {
      mosque_id: ctx.mosqueId,
      homework_id: homeworkId,
      student_profile_id: studentId,
      scores: normaliseScores(input.scores, hw.rubric.length),
      comment: input.comment?.trim().slice(0, 500) || null,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    },
    { onConflict: "homework_id,student_profile_id" },
  );
  if (error) return failDb(error.message);
  return succeed();
}

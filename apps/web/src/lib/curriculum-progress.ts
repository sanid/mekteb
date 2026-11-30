import type { SupabaseClient } from "@supabase/supabase-js";

import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";
import { fetchAll } from "@/lib/supabase/fetch-all";

export type CurriculumGrid = {
  topics: { id: string; title: string }[];
  topicId: string | null;
  lessons: { id: string; title: string }[];
  /** `${studentId}:${lessonId}` */
  completed: Set<string>;
  /** Lessons the group has homework for (started, not necessarily finished). */
  inProgress: Set<string>;
};

/**
 * Lessons of one topic × students, for the curriculum heatmap. Without an
 * explicit topic it opens the topic of the group's most recent lesson-linked
 * homework, else the first topic.
 */
export async function loadGroupCurriculum(
  supabase: SupabaseClient<Database>,
  mosqueId: string,
  groupId: string,
  studentIds: string[],
  topicParam?: string | null,
): Promise<CurriculumGrid> {
  const [{ data: topics }, { data: homework }] = await Promise.all([
    supabase.from("topics").select("id, title").eq("mosque_id", mosqueId).order("sort_order").order("title"),
    supabase
      .from("homework_assignments")
      .select("lesson_id, created_at, lessons(topic_id)")
      .eq("group_id", groupId)
      .not("lesson_id", "is", null)
      .order("created_at", { ascending: false }),
  ]);

  const inProgress = new Set((homework ?? []).map((h) => h.lesson_id!).filter(Boolean));
  const recentTopic = (homework ?? []).map((h) => (h.lessons as { topic_id: string | null } | null)?.topic_id).find(Boolean) ?? null;
  const topicId =
    (topicParam && (topics ?? []).some((t) => t.id === topicParam) ? topicParam : null) ??
    recentTopic ??
    (topics ?? [])[0]?.id ??
    null;

  const { data: lessons } = topicId
    ? await supabase
        .from("lessons")
        .select("id, title")
        .eq("mosque_id", mosqueId)
        .eq("topic_id", topicId)
        .order("sort_order")
        .order("title")
    : { data: [] as { id: string; title: string }[] };

  const lessonIds = (lessons ?? []).map((l) => l.id);
  // Lessons × students can pass the 1000-row cap (40 lessons × 30 students).
  const completions =
    lessonIds.length && studentIds.length
      ? await fetchAll((from, to) =>
          supabase
            .from("lesson_completions")
            .select("student_profile_id, lesson_id")
            .in("lesson_id", lessonIds)
            .in("student_profile_id", studentIds)
            .order("id")
            .range(from, to),
        )
      : [];

  return {
    topics: topics ?? [],
    topicId,
    lessons: lessons ?? [],
    completed: new Set((completions ?? []).map((c) => `${c.student_profile_id}:${c.lesson_id}`)),
    inProgress,
  };
}

/** `CurriculumGrid` with its sets as arrays, for JSON responses. */
export function serialiseCurriculum(grid: CurriculumGrid) {
  return {
    topics: grid.topics,
    topicId: grid.topicId,
    lessons: grid.lessons,
    /** `${studentId}:${lessonId}` for every completed cell. */
    completed: [...grid.completed],
    /** Lessons the group has homework for (started, not necessarily finished). */
    inProgress: [...grid.inProgress],
  };
}

/**
 * Ticks a lesson off (or back on) for a student. Teachers of the student's
 * groups and admins may; RLS on `lesson_completions` enforces that and that
 * the lesson is the mosque's.
 */
export async function setLessonCompletedCore(
  supabase: SupabaseClient<Database>,
  userId: string,
  studentId: string,
  lessonId: string,
  completed: boolean,
): Promise<ServiceResult> {
  const { data: student } = await supabase.from("student_profiles").select("mosque_id").eq("id", studentId).maybeSingle();
  if (!student) return fail("student_not_found");

  const { error } = completed
    ? await supabase.from("lesson_completions").upsert(
        { mosque_id: student.mosque_id, student_profile_id: studentId, lesson_id: lessonId, created_by: userId, updated_by: userId },
        { onConflict: "student_profile_id,lesson_id" },
      )
    : await supabase.from("lesson_completions").delete().eq("student_profile_id", studentId).eq("lesson_id", lessonId);
  if (error) return failDb(error.message);
  return succeed();
}

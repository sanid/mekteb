import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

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
  const { data: completions } =
    lessonIds.length && studentIds.length
      ? await supabase
          .from("lesson_completions")
          .select("student_profile_id, lesson_id")
          .in("lesson_id", lessonIds)
          .in("student_profile_id", studentIds)
      : { data: [] as { student_profile_id: string; lesson_id: string }[] };

  return {
    topics: topics ?? [],
    topicId,
    lessons: lessons ?? [],
    completed: new Set((completions ?? []).map((c) => `${c.student_profile_id}:${c.lesson_id}`)),
    inProgress,
  };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { renderToBuffer } from "@react-pdf/renderer";

import { buildDiplomaDoc, buildCustomDiplomaDoc, type DiplomaVariant } from "@/lib/diploma-pdf";
import { dateFormatLocale } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";

export const DIPLOMA_VARIANTS: DiplomaVariant[] = ["clean", "fancy", "islamic"];

type Translate = (key: string) => string;

/**
 * Renders the diploma PDF for a passed exam session. Shared by the
 * examiner's route and the parent's download; the caller authorises the
 * request and passes a client that can read the session, names and branding.
 * Returns null when the session is not a passed exam of this mosque.
 */
export async function renderDiploma(
  supabase: SupabaseClient<Database>,
  opts: { sessionId: string; mosqueId: string; locale: string; variant: DiplomaVariant; t: Translate },
): Promise<{ buffer: Buffer; studentName: string; diplomaGeneratedAt: string | null } | null> {
  const { sessionId, locale, variant, t } = opts;
  const ctx = { mosqueId: opts.mosqueId };

  const { data: session } = await supabase
    .from("exam_sessions")
    .select(
      "id, status, exam_date, diploma_generated_at, examiner_profile_id, from_group_id, student_profiles(full_name), groups!exam_sessions_from_group_id_fkey(name)",
    )
    .eq("id", sessionId)
    .eq("mosque_id", ctx.mosqueId)
    .eq("status", "passed")
    .maybeSingle();

  if (!session) return null;

  const [{ data: examinerProfile }, { data: groupTeacher }] = await Promise.all([
    supabase
      .from("teacher_profiles")
      .select("profiles(full_name, display_name)")
      .eq("id", session.examiner_profile_id)
      .maybeSingle(),
    session.from_group_id
      ? supabase
          .from("teacher_group_links")
          .select("teacher_profiles(profiles(full_name, display_name))")
          .eq("group_id", session.from_group_id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const pickName = (p: { full_name: string | null; display_name: string | null } | null | undefined) =>
    p?.full_name ?? p?.display_name ?? null;
  const examinerName = pickName(examinerProfile?.profiles as never);
  const groupTeacherName = pickName(
    ((groupTeacher?.teacher_profiles as never) as { profiles: { full_name: string | null; display_name: string | null } | null } | null)?.profiles ?? null,
  );

  const { data: branding } = await supabase
    .from("mosque_branding")
    .select("primary_color")
    .eq("mosque_id", ctx.mosqueId)
    .maybeSingle();

  const { data: mosque } = await supabase
    .from("mosques")
    .select("name")
    .eq("id", ctx.mosqueId)
    .maybeSingle();

  const student = (session.student_profiles as { full_name: string } | null)?.full_name ?? t("student");
  const groupName = (session.groups as { name: string } | null)?.name ?? t("group");
  const primaryColor = branding?.primary_color ?? "#1d4ed8";
  const mosqueName = mosque?.name ?? "Mosque";

  const dateLocale = dateFormatLocale(locale);
  const formattedDate = new Date(session.exam_date).toLocaleDateString(dateLocale, {
    year: "numeric", month: "long", day: "numeric",
  });

  // Fetch active custom template from DB
  const { data: activeTemplate } = await supabase
    .from("diploma_templates")
    .select("*")
    .eq("mosque_id", ctx.mosqueId)
    .eq("is_active", true)
    .maybeSingle();

  // If a standard template is active, extract its text overrides from elements
  const diplomaInput = {
    mosqueName,
    primaryColor,
    studentName: student,
    groupName,
    teacherName: groupTeacherName,
    examinerName,
    formattedDate,
    i18n: {
      title:    t("title"),
      subtitle: t("subtitle"),
      certify:  t("certify"),
      body:     t("body"),
      examiner: t("examiner"),
      teacher:  t("teacher"),
      date:     t("date"),
    },
    variant,
  };

  const doc = activeTemplate
    ? buildCustomDiplomaDoc(activeTemplate, diplomaInput)
    : buildDiplomaDoc(diplomaInput);

  const buffer = await renderToBuffer(doc);


  return { buffer, studentName: student, diplomaGeneratedAt: session.diploma_generated_at };
}

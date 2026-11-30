import { createAdminClient } from "@/lib/supabase/admin";

/**
 * What happened in an exam or written-test flow. Each kind has a
 * `template_key` that the inbox, push and email render in the reader's own
 * language (`notificationText`, web and mobile).
 */
export type ExamNotice =
  /** The examiner accepted a request and proposed a first date. */
  | { kind: "proposed"; date: string }
  /** The examiner proposed a different date for an existing session. */
  | { kind: "rescheduled"; date: string }
  /** The date is fixed — `date` when the confirming side knows it. */
  | { kind: "confirmed"; date?: string | null }
  /** A parent or student suggested another date. */
  | { kind: "counter"; date: string }
  | { kind: "cancelled" }
  /** `summary` is the examiner's own words, shown as the body when given. */
  | { kind: "result"; passed: boolean; summary?: string | null }
  | { kind: "retake"; date: string }
  | { kind: "written_test_submitted"; title: string }
  | { kind: "written_test_graded"; title: string; passed: boolean };

type NoticeFields = {
  subject: string;
  body: string;
  templateKey: string;
  templateParams: Record<string, string>;
};

/**
 * Subject, body and template for one exam notice.
 *
 * `subject`/`body` are only the stored fallback, for app versions that do
 * not know the key yet. They stay German, as they were before the keys
 * existed, so nobody on an old app sees the wording change.
 */
export function examNotice(notice: ExamNotice): NoticeFields {
  switch (notice.kind) {
    case "proposed":
      return {
        subject: `Prüfung: vorgeschlagener Termin ${notice.date}`,
        body: `Ein Prüfungstermin am ${notice.date} wurde vorgeschlagen. Bitte bestätigen oder einen anderen Termin vorschlagen.`,
        templateKey: "exam.proposed",
        templateParams: { date: notice.date },
      };
    case "rescheduled":
      return {
        subject: `Prüfung: neuer Terminvorschlag ${notice.date}`,
        body: `Der Prüfer hat den Termin ${notice.date} vorgeschlagen.`,
        templateKey: "exam.rescheduled",
        templateParams: { date: notice.date },
      };
    case "confirmed":
      return {
        subject: "Prüfung: Termin bestätigt",
        body: notice.date
          ? `Der Prüfungstermin ${notice.date} wurde bestätigt.`
          : "Der vorgeschlagene Prüfungstermin wurde bestätigt.",
        templateKey: "exam.confirmed",
        templateParams: notice.date ? { date: notice.date } : {},
      };
    case "counter":
      return {
        subject: `Prüfung: Gegenvorschlag ${notice.date}`,
        body: `Ein neuer Terminvorschlag ${notice.date} wurde gemacht.`,
        templateKey: "exam.counter",
        templateParams: { date: notice.date },
      };
    case "cancelled":
      return {
        subject: "Prüfung: Termin storniert",
        body: "Der Prüfungstermin wurde storniert.",
        templateKey: "exam.cancelled",
        templateParams: {},
      };
    case "result":
      return {
        subject: `Prüfung: Ergebnis ${notice.passed ? "bestanden" : "nicht bestanden"}`,
        body: notice.summary ?? "",
        templateKey: "exam.result",
        templateParams: {
          result: notice.passed ? "passed" : "failed",
          ...(notice.summary ? { summary: notice.summary } : {}),
        },
      };
    case "retake":
      return {
        subject: `Prüfung: Nachprüfung vorgeschlagen am ${notice.date}`,
        body: `Eine Nachprüfung wurde für ${notice.date} vorgeschlagen.`,
        templateKey: "exam.retake",
        templateParams: { date: notice.date },
      };
    case "written_test_submitted":
      return {
        subject: `Test eingereicht: ${notice.title}`,
        body: `Ein Schüler hat den schriftlichen Test "${notice.title}" eingereicht. Sie können ihn jetzt bewerten.`,
        templateKey: "written_test.submitted",
        templateParams: { title: notice.title },
      };
    case "written_test_graded":
      return {
        subject: `Testergebnis: ${notice.title}`,
        body: `Der schriftliche Test "${notice.title}" wurde bewertet: ${notice.passed ? "Bestanden" : "Nicht bestanden"}.\n\nDie Ergebnisse und Kommentare des Prüfers sind jetzt verfügbar.`,
        templateKey: "written_test.graded",
        templateParams: { title: notice.title, result: notice.passed ? "passed" : "failed" },
      };
  }
}

export async function enqueueExamNotifications(args: {
  mosqueId: string;
  recipientProfileIds: string[];
  subject: string;
  body: string;
  /** What happened, for the client to render in the reader's locale. */
  templateKey?: string;
  templateParams?: Record<string, string>;
}): Promise<void> {
  const recipients = Array.from(
    new Set(args.recipientProfileIds.filter((id): id is string => !!id)),
  );
  if (recipients.length === 0) return;
  const admin = createAdminClient();
  const rows = recipients.map((id) => ({
    mosque_id: args.mosqueId,
    recipient_profile_id: id,
    subject: args.subject,
    body: args.body,
    channel: "email" as const,
    // 'sent' = delivered to the in-app inbox. Without this the row defaults
    // to 'pending', which the email cron and the push sender both filter out —
    // exam/written-test notifications would only ever appear in the inbox.
    status: "sent" as const,
    ...(args.templateKey ? { template_key: args.templateKey } : {}),
    ...(args.templateParams ? { template_params: args.templateParams } : {}),
  }));
  await admin.from("notification_queue").insert(rows);
}

export type ExamRecipients = {
  parents: string[];
  student: string | null;
  examiner: string | null;
  requestingTeacher: string | null;
};

/**
 * Resolve recipient profile IDs for a given exam session.
 * Uses the service-role client so RLS does not interfere with parent/teacher
 * lookups across mosque-scoped tables.
 */
export async function resolveExamRecipients(sessionId: string): Promise<ExamRecipients> {
  const admin = createAdminClient();

  const { data: session } = await admin
    .from("exam_sessions")
    .select("id, student_profile_id, examiner_profile_id, exam_request_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) {
    return { parents: [], student: null, examiner: null, requestingTeacher: null };
  }

  const [parentsRes, studentRes, examinerRes, requestRes] = await Promise.all([
    admin
      .from("parent_student_links")
      .select("parent_profiles(profile_id)")
      .eq("student_profile_id", session.student_profile_id),
    admin
      .from("student_profiles")
      .select("profile_id")
      .eq("id", session.student_profile_id)
      .maybeSingle(),
    admin
      .from("teacher_profiles")
      .select("profile_id")
      .eq("id", session.examiner_profile_id)
      .maybeSingle(),
    session.exam_request_id
      ? admin
          .from("exam_requests")
          .select("requested_by, teacher_profiles!exam_requests_requested_by_fkey(profile_id)")
          .eq("id", session.exam_request_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const parents = ((parentsRes.data ?? []) as Array<{
    parent_profiles: { profile_id: string | null } | null;
  }>)
    .map((r) => r.parent_profiles?.profile_id ?? null)
    .filter((v): v is string => !!v);

  const requestData = requestRes.data as
    | { teacher_profiles: { profile_id: string | null } | null }
    | null;

  return {
    parents,
    student: studentRes.data?.profile_id ?? null,
    examiner: examinerRes.data?.profile_id ?? null,
    requestingTeacher: requestData?.teacher_profiles?.profile_id ?? null,
  };
}

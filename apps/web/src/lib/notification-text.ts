import { formatDate } from "@/lib/format";

/**
 * Renders a notification in the reader's language.
 *
 * The fanout triggers store English sentences in `subject`/`body` — the
 * database cannot know which of four locales each recipient reads. Since
 * `20260805000300_notification_templates` they also record what happened
 * (`template_key`) and the values involved (`template_params`); this turns
 * that back into a sentence.
 *
 * Mirrors `apps/mobile/src/lib/notification-text.ts`. The two must agree,
 * which is why both read the same `Notifications` message keys.
 *
 * Anything without a key — rows written before the migration, and
 * announcements, whose text is the announcement itself — falls back to the
 * stored words rather than to a blank card.
 */
export type TemplatedNotification = {
  subject: string | null;
  body: string;
  created_at: string;
  template_key?: string | null;
  template_params?: Record<string, unknown> | null;
};

type Translate = (key: string, values?: Record<string, string | number>) => string;

function str(params: Record<string, unknown>, key: string): string | null {
  const value = params[key];
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

export function notificationText(
  n: TemplatedNotification,
  t: Translate,
  locale: string,
  noSubjectLabel: string,
): { subject: string; body: string } {
  const params = (n.template_params ?? {}) as Record<string, unknown>;
  const day = (value: string) =>
    formatDate(value, locale, { day: "numeric", month: "long" });

  switch (n.template_key) {
    case "message.new": {
      const sender = str(params, "sender") ?? t("tplSomeone");
      return {
        subject: str(params, "threadSubject") ?? t("tplNewMessageSubject"),
        body: t("tplNewMessageBody", { sender }),
      };
    }

    case "homework.new": {
      const title = str(params, "title") ?? "";
      const group = str(params, "group") ?? t("tplYourClass");
      const dueDate = str(params, "dueDate");
      return {
        subject: t("tplNewHomeworkSubject", { title }),
        body: dueDate
          ? t("tplNewHomeworkDue", { title, group, dueDate: day(dueDate) })
          : t("tplNewHomeworkBody", { title, group }),
      };
    }

    case "attendance.absent": {
      const student = str(params, "student") ?? t("tplYourChild");
      const group = str(params, "group") ?? t("tplYourClass");
      const date = str(params, "date");
      return {
        subject: t("tplAbsentSubject", { student }),
        body: t("tplAbsentBody", {
          student,
          group,
          date: day(date ?? n.created_at),
        }),
      };
    }

    case "lesson.cancelled": {
      const group = str(params, "group") ?? t("tplLessonCancelledNoGroup");
      const date = str(params, "date");
      const startTime = str(params, "startTime");
      const reason = str(params, "notes");
      return {
        subject: t("tplLessonCancelledSubject", { group }),
        body:
          t("tplLessonCancelledBody", {
            group,
            date: date ? day(date) : day(n.created_at),
            time: startTime ?? "",
          }) + (reason ? t("tplLessonCancelledReason", { reason }) : ""),
      };
    }

    case "absence.reported": {
      const student = str(params, "student") ?? t("tplAStudent");
      const startDate = str(params, "startDate");
      const endDate = str(params, "endDate");
      const reason = str(params, "reason");
      const from = day(startDate ?? n.created_at);
      return {
        subject: t("tplAbsenceReportedSubject", { student }),
        body:
          (endDate && endDate !== startDate
            ? t("tplAbsenceReportedRange", { student, from, until: day(endDate) })
            : t("tplAbsenceReportedDay", { student, date: from })) +
          (reason ? t("tplLessonCancelledReason", { reason }) : ""),
      };
    }

    case "attendance.streak": {
      const student = str(params, "student") ?? t("tplAStudent");
      const group = str(params, "group") ?? t("tplYourClass");
      const count = Number(params.count) || 0;
      const date = str(params, "date");
      return {
        subject: t("tplAbsenceStreakSubject", { student, count }),
        body: t("tplAbsenceStreakBody", { student, group, count, date: day(date ?? n.created_at) }),
      };
    }

    case "event.new": {
      const title = str(params, "title") ?? "";
      const date = str(params, "date");
      const startTime = str(params, "startTime") ?? "";
      const location = str(params, "location");
      return {
        subject: t("tplEventSubject", { title }),
        body:
          t("tplEventBody", { title, date: day(date ?? n.created_at), time: startTime }) +
          (location ? t("tplEventLocation", { location }) : "") +
          (params.rsvp === true ? t("tplEventRsvp") : ""),
      };
    }

    case "group.substitute": {
      const group = str(params, "group") ?? t("tplYourClass");
      const from = str(params, "from");
      const until = str(params, "until");
      const by = str(params, "by");
      const note = str(params, "note");
      return {
        subject: t("tplSubstituteSubject", { group }),
        body:
          t("tplSubstituteBody", { group, from: day(from ?? n.created_at), until: day(until ?? n.created_at) }) +
          (by ? t("tplSubstituteBy", { by }) : "") +
          (note ? t("tplLessonCancelledReason", { reason: note }) : ""),
      };
    }

    case "group.post": {
      const group = str(params, "group") ?? t("tplYourClass");
      const author = str(params, "author") ?? t("tplSomeone");
      const excerpt = str(params, "excerpt") ?? "";
      return {
        subject: t("tplGroupPostSubject", { group }),
        body: t("tplGroupPostBody", { author, excerpt }),
      };
    }

    case "reminder.homework": {
      const title = str(params, "title") ?? "";
      const group = str(params, "group") ?? t("tplYourClass");
      const student = str(params, "student") ?? t("tplYourChild");
      return {
        subject: t("tplReminderHomeworkSubject", { title }),
        body: t("tplReminderHomeworkBody", { student, title, group }),
      };
    }

    case "reminder.exam": {
      const student = str(params, "student") ?? t("tplYourChild");
      return {
        subject: t("tplReminderExamSubject"),
        body: t("tplReminderExamBody", { student }),
      };
    }

    case "digest.weekly": {
      const student = str(params, "student") ?? t("tplYourChild");
      const num = (k: string) => Number(params[k]) || 0;
      return {
        subject: t("tplDigestSubject", { student }),
        body: t("tplDigestBody", {
          attended: num("attended"),
          absent: num("absent"),
          homework: num("homeworkDue"),
          notes: num("notes"),
        }),
      };
    }

    case "written_test.new": {
      const title = str(params, "title") ?? "";
      return {
        subject: t("tplWrittenTestSubject", { title }),
        body: t("tplWrittenTestBody"),
      };
    }

    // Exam and written-test flows (lib/exam-notifications.ts `examNotice`).
    case "exam.proposed":
    case "exam.rescheduled":
    case "exam.counter":
    case "exam.retake": {
      const raw = str(params, "date");
      const date = raw ? day(raw) : "";
      const keys = {
        "exam.proposed": ["tplExamProposedSubject", "tplExamProposedBody"],
        "exam.rescheduled": ["tplExamRescheduledSubject", "tplExamRescheduledBody"],
        "exam.counter": ["tplExamCounterSubject", "tplExamCounterBody"],
        "exam.retake": ["tplExamRetakeSubject", "tplExamRetakeBody"],
      }[n.template_key];
      return { subject: t(keys[0], { date }), body: t(keys[1], { date }) };
    }

    case "exam.confirmed": {
      const raw = str(params, "date");
      return {
        subject: t("tplExamConfirmedSubject"),
        body: raw
          ? t("tplExamConfirmedBody", { date: day(raw) })
          : t("tplExamConfirmedBodyNoDate"),
      };
    }

    case "exam.cancelled":
      return { subject: t("tplExamCancelledSubject"), body: t("tplExamCancelledBody") };

    case "exam.result": {
      const passed = str(params, "result") === "passed";
      return {
        subject: t(passed ? "tplExamResultPassedSubject" : "tplExamResultFailedSubject"),
        // The examiner's own summary, in whatever language they wrote it.
        body: str(params, "summary") ?? t("tplExamResultBody"),
      };
    }

    case "written_test.submitted": {
      const title = str(params, "title") ?? "";
      return {
        subject: t("tplWrittenTestSubmittedSubject", { title }),
        body: t("tplWrittenTestSubmittedBody", { title }),
      };
    }

    case "written_test.graded": {
      const title = str(params, "title") ?? "";
      const passed = str(params, "result") === "passed";
      return {
        subject: t("tplWrittenTestGradedSubject", { title }),
        body: t(passed ? "tplWrittenTestGradedPassed" : "tplWrittenTestGradedFailed", { title }),
      };
    }

    default:
      return { subject: n.subject ?? noSubjectLabel, body: n.body };
  }
}

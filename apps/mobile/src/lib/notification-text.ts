import { formatDate, t } from "./i18n";
import type { NotificationItem } from "./types";

/**
 * Turns a notification row into text in the reader's language.
 *
 * The database writes English sentences into `subject`/`body` — it has to
 * write *something*, and it cannot know which of four locales each recipient
 * reads. Since `20260805000300_notification_templates` it also records what
 * happened (`template_key`) and the values involved (`template_params`), which
 * is what this renders.
 *
 * Rows written before that migration, and announcements (whose text is the
 * announcement itself, written by a human in the mosque's language), have no
 * key and fall back to the stored text — never to a blank card.
 */
type Params = Record<string, unknown>;

function str(params: Params, key: string): string | null {
  const value = params[key];
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

export function notificationText(n: NotificationItem): {
  subject: string;
  body: string | null;
} {
  const key = n.template_key;
  const params = (n.template_params ?? {}) as Params;

  const tn = (k: string, vars?: Record<string, string | number>) =>
    t("Notifications", k, vars);

  switch (key) {
    case "message.new": {
      // A thread with a subject is named by it; the sender's name is the news
      // either way. `sender` is null when the author's profile is gone.
      const sender = str(params, "sender") ?? tn("tplSomeone");
      return {
        subject: str(params, "threadSubject") ?? tn("tplNewMessageSubject"),
        body: tn("tplNewMessageBody", { sender }),
      };
    }

    case "homework.new": {
      const title = str(params, "title") ?? "";
      const group = str(params, "group") ?? tn("tplYourClass");
      const dueDate = str(params, "dueDate");
      return {
        subject: tn("tplNewHomeworkSubject", { title }),
        body: dueDate
          ? tn("tplNewHomeworkDue", {
              title,
              group,
              // The row stores an ISO date so the locale decides how it reads.
              dueDate: formatDate(dueDate, { day: "numeric", month: "long" }),
            })
          : tn("tplNewHomeworkBody", { title, group }),
      };
    }

    case "attendance.absent": {
      const student = str(params, "student") ?? tn("tplYourChild");
      const group = str(params, "group") ?? tn("tplYourClass");
      const date = str(params, "date");
      return {
        subject: tn("tplAbsentSubject", { student }),
        body: tn("tplAbsentBody", {
          student,
          group,
          date: date
            ? formatDate(date, { day: "numeric", month: "long" })
            : formatDate(n.created_at, { day: "numeric", month: "long" }),
        }),
      };
    }

    case "lesson.cancelled": {
      const group = str(params, "group") ?? tn("tplLessonCancelledNoGroup");
      const date = str(params, "date");
      const startTime = str(params, "startTime");
      const reason = str(params, "notes");
      return {
        subject: tn("tplLessonCancelledSubject", { group }),
        body:
          tn("tplLessonCancelledBody", {
            group,
            date: date
              ? formatDate(date, { day: "numeric", month: "long" })
              : formatDate(n.created_at, { day: "numeric", month: "long" }),
            time: startTime ?? "",
          }) + (reason ? tn("tplLessonCancelledReason", { reason }) : ""),
      };
    }

    case "absence.reported": {
      const student = str(params, "student") ?? tn("tplAStudent");
      const startDate = str(params, "startDate");
      const endDate = str(params, "endDate");
      const reason = str(params, "reason");
      const day = (value: string) => formatDate(value, { day: "numeric", month: "long" });
      const from = day(startDate ?? n.created_at);
      return {
        subject: tn("tplAbsenceReportedSubject", { student }),
        body:
          (endDate && endDate !== startDate
            ? tn("tplAbsenceReportedRange", { student, from, until: day(endDate) })
            : tn("tplAbsenceReportedDay", { student, date: from })) +
          (reason ? tn("tplLessonCancelledReason", { reason }) : ""),
      };
    }

    case "attendance.streak": {
      const student = str(params, "student") ?? tn("tplAStudent");
      const group = str(params, "group") ?? tn("tplYourClass");
      const count = Number(params.count) || 0;
      const date = str(params, "date");
      return {
        subject: tn("tplAbsenceStreakSubject", { student, count }),
        body: tn("tplAbsenceStreakBody", { student, group, count, date: formatDate(date ?? n.created_at, { day: "numeric", month: "long" }) }),
      };
    }

    case "event.new": {
      const title = str(params, "title") ?? "";
      const date = str(params, "date");
      const startTime = str(params, "startTime") ?? "";
      const location = str(params, "location");
      return {
        subject: tn("tplEventSubject", { title }),
        body:
          tn("tplEventBody", { title, date: formatDate(date ?? n.created_at, { day: "numeric", month: "long" }), time: startTime }) +
          (location ? tn("tplEventLocation", { location }) : "") +
          (params.rsvp === true ? tn("tplEventRsvp") : ""),
      };
    }

    case "group.substitute": {
      const group = str(params, "group") ?? tn("tplYourClass");
      const from = str(params, "from");
      const until = str(params, "until");
      const by = str(params, "by");
      const note = str(params, "note");
      return {
        subject: tn("tplSubstituteSubject", { group }),
        body:
          tn("tplSubstituteBody", { group, from: formatDate(from ?? n.created_at, { day: "numeric", month: "long" }), until: formatDate(until ?? n.created_at, { day: "numeric", month: "long" }) }) +
          (by ? tn("tplSubstituteBy", { by }) : "") +
          (note ? tn("tplLessonCancelledReason", { reason: note }) : ""),
      };
    }

    case "group.post": {
      const group = str(params, "group") ?? tn("tplYourClass");
      const author = str(params, "author") ?? tn("tplSomeone");
      const excerpt = str(params, "excerpt") ?? "";
      return {
        subject: tn("tplGroupPostSubject", { group }),
        body: tn("tplGroupPostBody", { author, excerpt }),
      };
    }

    case "reminder.homework": {
      const title = str(params, "title") ?? "";
      const group = str(params, "group") ?? tn("tplYourClass");
      const student = str(params, "student") ?? tn("tplYourChild");
      return {
        subject: tn("tplReminderHomeworkSubject", { title }),
        body: tn("tplReminderHomeworkBody", { student, title, group }),
      };
    }

    case "reminder.exam": {
      const student = str(params, "student") ?? tn("tplYourChild");
      return {
        subject: tn("tplReminderExamSubject"),
        body: tn("tplReminderExamBody", { student }),
      };
    }

    case "digest.weekly": {
      const student = str(params, "student") ?? tn("tplYourChild");
      const num = (k: string) => Number(params[k]) || 0;
      return {
        subject: tn("tplDigestSubject", { student }),
        body: tn("tplDigestBody", {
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
        subject: tn("tplWrittenTestSubject", { title }),
        body: tn("tplWrittenTestBody"),
      };
    }

    // Exam and written-test flows (lib/exam-notifications.ts `examNotice`).
    case "exam.proposed":
    case "exam.rescheduled":
    case "exam.counter":
    case "exam.retake": {
      const raw = str(params, "date");
      const date = raw ? formatDate(raw, { day: "numeric", month: "long" }) : "";
      const keys = {
        "exam.proposed": ["tplExamProposedSubject", "tplExamProposedBody"],
        "exam.rescheduled": ["tplExamRescheduledSubject", "tplExamRescheduledBody"],
        "exam.counter": ["tplExamCounterSubject", "tplExamCounterBody"],
        "exam.retake": ["tplExamRetakeSubject", "tplExamRetakeBody"],
      }[key];
      return { subject: tn(keys[0], { date }), body: tn(keys[1], { date }) };
    }

    case "exam.confirmed": {
      const raw = str(params, "date");
      return {
        subject: tn("tplExamConfirmedSubject"),
        body: raw
          ? tn("tplExamConfirmedBody", { date: formatDate(raw, { day: "numeric", month: "long" }) })
          : tn("tplExamConfirmedBodyNoDate"),
      };
    }

    case "exam.cancelled":
      return { subject: tn("tplExamCancelledSubject"), body: tn("tplExamCancelledBody") };

    case "exam.result": {
      const passed = str(params, "result") === "passed";
      return {
        subject: tn(passed ? "tplExamResultPassedSubject" : "tplExamResultFailedSubject"),
        // The examiner's own summary, in whatever language they wrote it.
        body: str(params, "summary") ?? tn("tplExamResultBody"),
      };
    }

    case "written_test.submitted": {
      const title = str(params, "title") ?? "";
      return {
        subject: tn("tplWrittenTestSubmittedSubject", { title }),
        body: tn("tplWrittenTestSubmittedBody", { title }),
      };
    }

    case "written_test.graded": {
      const title = str(params, "title") ?? "";
      const passed = str(params, "result") === "passed";
      return {
        subject: tn("tplWrittenTestGradedSubject", { title }),
        body: tn(passed ? "tplWrittenTestGradedPassed" : "tplWrittenTestGradedFailed", { title }),
      };
    }

    default:
      return {
        subject: n.subject || t("Notifications", "noSubject"),
        body: n.body,
      };
  }
}

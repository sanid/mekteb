import type { Json } from "../openapi";

/**
 * Endpoints for the family/community features: events & RSVP, absence
 * reports, care info, homework templates & rubrics, substitute handover,
 * the curriculum heatmap, hifz motivation and the enrolment waitlist.
 * Each shares its rules with the matching web portal action via a `lib/`
 * service, so the two cannot drift.
 */

const UNAUTH = { $ref: "#/components/responses/Unauthorized" };
const BAD = { $ref: "#/components/responses/BadRequest" };
const FORBIDDEN = { $ref: "#/components/responses/Forbidden" };
const NOTFOUND = { $ref: "#/components/responses/NotFound" };
const security = [{ bearerAuth: [] }];

const uuid = { type: "string", format: "uuid" } as const;
const date = { type: "string", format: "date" } as const;
const str = { type: "string" } as const;
const nstr = { type: "string", nullable: true } as const;

function envelope(data: Json): Json {
  return { type: "object", properties: { ok: { type: "boolean", enum: [true] }, data } };
}

function op(
  tag: string,
  summary: string,
  description: string,
  opts: { body?: Json; data?: Json; status?: number; errors?: Json[] } = {},
): Json {
  const responses: Record<string, Json> = {
    [opts.status ?? 200]: {
      description: "Success.",
      content: { "application/json": { schema: envelope(opts.data ?? { nullable: true }) } },
    },
    401: UNAUTH,
  };
  for (const e of opts.errors ?? [BAD, FORBIDDEN]) {
    const code = e === BAD ? 400 : e === FORBIDDEN ? 403 : 404;
    responses[code] = e;
  }
  return {
    tags: [tag],
    summary,
    description,
    security,
    ...(opts.body
      ? { requestBody: { required: true, content: { "application/json": { schema: opts.body } } } }
      : {}),
    responses,
  };
}

const obj = (properties: Record<string, Json>, required: string[] = []): Json => ({ type: "object", properties, required });

export const communityPaths: Record<string, Json> = {
  // ── Events ──────────────────────────────────────────────────────────────
  "/api/v1/events": {
    get: op("Events", "Upcoming events", "Events the caller can see (visibility by role), soonest first, with the caller's own RSVP as `my_response`.", {
      data: { type: "array", items: obj({ id: uuid, title: str, date, start_time: str, end_time: str, location: nstr, rsvp_enabled: { type: "boolean" }, my_response: { type: "string", enum: ["yes", "no", "maybe"], nullable: true } }) },
      errors: [],
    }),
  },
  "/api/v1/events/{id}": {
    get: op("Events", "Event detail", "The event, the caller's RSVP and its volunteer tasks with `taken` places and whether the caller `joined`.", {
      data: obj({ event: { type: "object" }, rsvp: { type: "object", nullable: true }, slots: { type: "array", items: obj({ id: uuid, title: str, capacity: { type: "integer" }, taken: { type: "integer" }, joined: { type: "boolean" } }) } }),
      errors: [NOTFOUND],
    }),
  },
  "/api/v1/events/{id}/rsvp": {
    put: op("Events", "Answer RSVP", "Sets or changes the caller's answer. Guests 0–20 (zero when declining), note up to 300 chars. `rsvp_closed` if the event takes no RSVPs.", {
      body: obj({ response: { type: "string", enum: ["yes", "no", "maybe"] }, guests: { type: "integer", minimum: 0, maximum: 20 }, note: nstr }, ["response"]),
    }),
  },
  "/api/v1/events/{id}/slots/{slotId}": {
    post: op("Events", "Volunteer for a task", "Joins the task; joining twice is a no-op. `slot_full` when no places are left."),
    delete: op("Events", "Withdraw from a task", "Leaves the task."),
  },
  "/api/v1/admin/events": {
    post: op("Admin · Events", "Create an event", "Creates a calendar event, optionally taking RSVPs (`rsvp_enabled`), announcing it, and with volunteer tasks.", {
      body: obj({ title: str, description: nstr, date, start_time: str, end_time: str, visibility: { type: "string", description: "`all`, or comma-separated roles" }, location: nstr, rsvp_enabled: { type: "boolean" }, announce: { type: "boolean" }, slots: { type: "array", items: obj({ title: str, capacity: { type: "integer" } }) } }, ["title", "date", "start_time", "end_time"]),
      data: obj({ id: uuid }),
      status: 201,
    }),
  },
  "/api/v1/admin/events/{id}": {
    get: op("Admin · Events", "Event attendance", "Who answered the RSVP (with `headcount` = yes + guests) and who volunteered for each task.", { errors: [NOTFOUND] }),
    delete: op("Admin · Events", "Delete an event", "Deletes the event with its RSVPs and tasks."),
  },
  "/api/v1/admin/events/{id}/slots": {
    post: op("Admin · Events", "Add a volunteer task", "Title up to 120 chars, 1–500 places.", { body: obj({ title: str, capacity: { type: "integer" } }, ["title"]), status: 201 }),
  },
  "/api/v1/admin/events/{id}/slots/{slotId}": {
    delete: op("Admin · Events", "Remove a volunteer task", "Removes the task and its sign-ups."),
  },

  // ── Absence reports & care info ─────────────────────────────────────────
  "/api/v1/parent/children/{id}/absences": {
    get: op("Parent", "Absence reports", "The child's reports, newest first.", {
      data: { type: "array", items: obj({ id: uuid, start_date: date, end_date: date, reason: nstr, created_at: str }) },
    }),
    post: op("Parent", "Report an absence", "Reports the child absent for up to 60 days, starting at most 7 days ago. Teachers are notified and see it in the register. Errors: `date_required`, `absence_dates_invalid`, `not_authorised`.", {
      body: obj({ start_date: date, end_date: { ...date, nullable: true }, reason: nstr }, ["start_date"]),
      data: obj({ id: uuid }),
      status: 201,
    }),
  },
  "/api/v1/parent/children/{id}/absences/{reportId}": {
    delete: op("Parent", "Withdraw a report", "Only the parent's own reports that have not ended (`not_allowed` otherwise)."),
  },
  "/api/v1/groups/{id}/attendance-context": {
    get: op("Teacher", "Register context", "For `?date=` (default today): parent-reported absences and health flags per student id, shown while taking attendance.", {
      data: obj({ date, reportedAbsences: { type: "object", additionalProperties: nstr }, careFlags: { type: "object", additionalProperties: str } }),
    }),
  },
  "/api/v1/students/{id}/care-info": {
    get: op("Students", "Care info", "Emergency contacts, allergies, medical notes and photo consent. Readable by the student's parents, teachers and admins; `canEdit` for parents and admins. `info` is null until filled in.", {
      data: obj({ info: { type: "object", nullable: true }, canEdit: { type: "boolean" } }),
      errors: [NOTFOUND],
    }),
    put: op("Students", "Save care info", "Up to 3 emergency contacts; `photo_consent` true/false/null.", {
      body: obj({ emergency_contacts: { type: "array", maxItems: 3, items: obj({ name: str, relation: str, phone: str }) }, allergies: nstr, medical_notes: nstr, photo_consent: { type: "boolean", nullable: true } }),
    }),
  },

  // ── Homework templates & rubrics ────────────────────────────────────────
  "/api/v1/teacher/homework-templates": {
    get: op("Teacher", "Homework templates", "The mosque's shared templates by title (title, body, lesson, rubric).", { errors: [] }),
  },
  "/api/v1/teacher/homework-templates/{id}": {
    delete: op("Teacher", "Delete a template", "Only its author or an admin (`not_allowed` otherwise)."),
  },
  "/api/v1/groups/{id}/homework/{homeworkId}/template": {
    post: op("Teacher", "Save homework as template", "Copies title, text, lesson and rubric into a new template.", { data: obj({ id: uuid }), status: 201 }),
  },
  "/api/v1/groups/{id}/homework/{homeworkId}/scores": {
    get: op("Teacher", "Rubric scores", "Scores given so far, one row per scored student.", {
      data: { type: "array", items: obj({ student_profile_id: uuid, scores: { type: "array", items: { type: "integer", minimum: 1, maximum: 3 } }, comment: nstr, updated_at: str }) },
    }),
  },
  "/api/v1/groups/{id}/homework/{homeworkId}/scores/{studentId}": {
    put: op("Teacher", "Score a student", "One 1–3 score per rubric criterion, in order (out-of-range values are clamped); comment up to 500 chars.", {
      body: obj({ scores: { type: "array", items: { type: "integer" } }, comment: nstr }, ["scores"]),
    }),
  },

  // ── Substitute handover ─────────────────────────────────────────────────
  "/api/v1/teacher/groups/{id}/substitution": {
    get: op("Teacher", "Handover panel", "Current and upcoming substitutes and the colleagues the group could go to. `canHandOver` is false for a substitute.", {
      data: obj({ canHandOver: { type: "boolean" }, substitutions: { type: "array" }, candidates: { type: "array" } }),
    }),
    post: op("Teacher", "Hand the group over", "Regular teachers only. Range up to 180 days. Errors: `no_teacher_selected`, `substitute_dates_invalid`, `already_linked`, `teacher_not_found`.", {
      body: obj({ teacher_profile_id: uuid, from: date, until: date, note: nstr }, ["teacher_profile_id", "from", "until"]),
      status: 201,
    }),
  },
  "/api/v1/teacher/groups/{id}/substitution/{linkId}": {
    delete: op("Teacher", "End a substitution early", "Regular teachers only."),
  },

  // ── Curriculum heatmap ──────────────────────────────────────────────────
  "/api/v1/groups/{id}/curriculum": {
    get: op("Teacher", "Curriculum heatmap", "One topic's lessons × the group's students (`?topic=`; default: the topic of the latest lesson homework). `completed` holds `studentId:lessonId` keys; `inProgress` lessons have homework set.", { data: obj({ topics: { type: "array" }, topicId: nstr, lessons: { type: "array" }, students: { type: "array" }, completed: { type: "array", items: str }, inProgress: { type: "array", items: uuid } }) }),
  },
  "/api/v1/students/{id}/curriculum": {
    get: op("Students", "Student curriculum", "The single-row heatmap for the student's first group, for the student, parents, teachers and admins. Null when not enrolled.", { errors: [NOTFOUND] }),
  },
  "/api/v1/students/{id}/lessons/{lessonId}": {
    put: op("Students", "Mark lesson completed", "Teachers of the student's groups and admins (RLS).", { body: obj({ completed: { type: "boolean" } }, ["completed"]) }),
  },

  // ── Hifz motivation ─────────────────────────────────────────────────────
  "/api/v1/student/hifz/motivation": {
    get: op("Student", "Hifz motivation", "Practice streak, badges (stable keys labelled by `Quran.badge_*`), today's revision pages and bookmarked ayahs due for review. Requires the `quran_hifz` plugin.", {
      data: obj({ streak: obj({ current: { type: "integer" }, longest: { type: "integer" } }), practisedToday: { type: "boolean" }, pagesMemorized: { type: "integer" }, badges: { type: "array", items: str }, revision: { type: "object", nullable: true }, dueReviews: { type: "array" } }),
      errors: [NOTFOUND],
    }),
  },
  "/api/v1/student/hifz/practice": {
    post: op("Student", "Log practice", "\"I practised today\" — idempotent, one entry per day.", { errors: [NOTFOUND] }),
  },
  "/api/v1/quran/saved-ayahs/{id}/revised": {
    post: op("Student", "Mark ayah revised", "Schedules the next review (1, 3, 7, 14, 30, then 60 days) and counts as practice.", { data: obj({ nextReviewOn: date }) }),
  },
  "/api/v1/parent/children/{id}/hifz-motivation": {
    get: op("Parent", "Child's hifz motivation", "As the student's view, without bookmarks (`dueReviews` is empty).", { errors: [FORBIDDEN, NOTFOUND] }),
  },

  // ── Capacity & waitlist ─────────────────────────────────────────────────
  "/api/v1/admin/groups/{id}/capacity": {
    put: op("Admin · Groups", "Set capacity", "Seat limit; `null` removes it. A full group refuses enrolments with `group_full`.", { body: obj({ capacity: { type: "integer", minimum: 1, nullable: true } }, ["capacity"]) }),
  },
  "/api/v1/admin/groups/{id}/waitlist": {
    get: op("Admin · Groups", "Group waitlist", "Capacity, current enrolment and waitlisted requests in queue order.", {
      data: obj({ capacity: { type: "integer", nullable: true }, enrolled: { type: "integer" }, waitlist: { type: "array", items: obj({ id: uuid, child_name: str, parent_name: str, created_at: str }) } }),
      errors: [NOTFOUND],
    }),
  },
  "/api/v1/admin/groups/{id}/waitlist/{requestId}": {
    post: op("Admin · Groups", "Promote from waitlist", "Creates the child as a student without a login, enrols them and approves the request. Errors: `group_full`, `student_limit_reached`, `request_not_found_or_processed`.", { data: obj({ studentProfileId: uuid }), status: 201, errors: [BAD, NOTFOUND] }),
  },
  "/api/v1/admin/enrollment-requests/{id}/waitlist": {
    put: op("Admin · Enrollment", "Waitlist a request", "Queues the request for `group_id`, or takes it off the waitlist with `null`.", { body: obj({ group_id: { ...uuid, nullable: true } }, ["group_id"]) }),
  },
};

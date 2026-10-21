import type { SupabaseClient } from "@supabase/supabase-js";

import { writeAuditLog } from "@/lib/audit";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

/**
 * Parent absence reports covering `date` for the given students, as the
 * `reportedAbsences` map `AttendanceTaker` expects: student id → reason.
 */
export async function reportedAbsencesOn(
  supabase: SupabaseClient<Database>,
  studentIds: string[],
  date: string,
): Promise<Record<string, string | null>> {
  if (studentIds.length === 0) return {};
  const { data } = await supabase
    .from("absence_reports")
    .select("student_profile_id, reason")
    .in("student_profile_id", studentIds)
    .lte("start_date", date)
    .gte("end_date", date);
  const map: Record<string, string | null> = {};
  for (const r of data ?? []) map[r.student_profile_id] = map[r.student_profile_id] ?? r.reason;
  return map;
}

/** Longest single report, and how far back one may start — mirrors the
 *  `absence_reports` check constraint and insert policy. */
export const ABSENCE_MAX_DAYS = 60;
export const ABSENCE_MAX_DAYS_BACK = 7;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

type ParentCtx = { userId: string; mosqueId: string; parentProfileId: string };

async function parentHasStudent(
  supabase: SupabaseClient<Database>,
  parentProfileId: string,
  studentId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("parent_student_links")
    .select("id")
    .eq("parent_profile_id", parentProfileId)
    .eq("student_profile_id", studentId)
    .maybeSingle();
  return Boolean(data);
}

export type AbsenceReport = { id: string; start_date: string; end_date: string; reason: string | null; created_at: string };

/** A child's absence reports, newest first. */
export async function listAbsenceReports(
  supabase: SupabaseClient<Database>,
  studentId: string,
): Promise<AbsenceReport[]> {
  const { data } = await supabase
    .from("absence_reports")
    .select("id, start_date, end_date, reason, created_at")
    .eq("student_profile_id", studentId)
    .order("start_date", { ascending: false })
    .limit(50);
  return data ?? [];
}

/**
 * A parent reports their child absent for a date range. Shared by the parent
 * portal and `/api/v1/parent/children/[id]/absences`.
 */
export async function reportAbsenceCore(
  supabase: SupabaseClient<Database>,
  ctx: ParentCtx,
  studentId: string,
  input: { startDate: string; endDate?: string | null; reason?: string | null },
  today = new Date().toISOString().slice(0, 10),
): Promise<ServiceResult<{ id: string }>> {
  const startDate = input.startDate;
  const endDate = input.endDate || startDate;
  const reason = input.reason?.trim().slice(0, 500) || null;

  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoDate.test(startDate) || !isoDate.test(endDate)) return fail("date_required");
  if (
    endDate < startDate ||
    endDate > addDays(startDate, ABSENCE_MAX_DAYS) ||
    startDate < addDays(today, -ABSENCE_MAX_DAYS_BACK)
  ) {
    return fail("absence_dates_invalid");
  }
  if (!(await parentHasStudent(supabase, ctx.parentProfileId, studentId))) return fail("not_authorised");

  const { data: report, error } = await supabase
    .from("absence_reports")
    .insert({
      mosque_id: ctx.mosqueId,
      student_profile_id: studentId,
      start_date: startDate,
      end_date: endDate,
      reason,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error) return failDb(error.message);

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "absence.reported",
    targetTable: "absence_reports",
    targetId: report.id,
    metadata: { student_profile_id: studentId, start_date: startDate, end_date: endDate },
  });
  return succeed({ id: report.id });
}

/**
 * Withdraws a report. RLS limits this to the parent's own, not-yet-ended
 * reports; an empty result means it was not theirs or is already over.
 */
export async function withdrawAbsenceCore(
  supabase: SupabaseClient<Database>,
  ctx: ParentCtx,
  studentId: string,
  reportId: string,
): Promise<ServiceResult> {
  const { data, error } = await supabase
    .from("absence_reports")
    .delete()
    .eq("id", reportId)
    .eq("student_profile_id", studentId)
    .select("id");
  if (error) return failDb(error.message);
  if (!data?.length) return fail("not_allowed");

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "absence.withdrawn",
    targetTable: "absence_reports",
    targetId: reportId,
    metadata: { student_profile_id: studentId },
  });
  return succeed();
}

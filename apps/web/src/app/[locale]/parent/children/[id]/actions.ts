"use server";

import { revalidatePath } from "next/cache";

import { requireParent } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/components/ActionForm";
import { dbActionErr } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";

export async function acknowledgeHomework(
  studentId: string,
  homeworkId: string,
): Promise<ActionResult> {
  const ctx = await requireParent();
  const supabase = await createClient();

  // Verify parent has access to this student
  const { data: link } = await supabase
    .from("parent_student_links")
    .select("id")
    .eq("parent_profile_id", ctx.parentProfileId)
    .eq("student_profile_id", studentId)
    .maybeSingle();

  if (!link) return await actionError("not_authorised");

  const { error } = await supabase.from("homework_submissions").upsert(
    {
      mosque_id: ctx.mosqueId,
      homework_id: homeworkId,
      student_profile_id: studentId,
      acknowledged_by: ctx.userId,
      acknowledged_at: new Date().toISOString(),
      created_by: ctx.userId,
      updated_by: ctx.userId,
    },
    { onConflict: "homework_id,student_profile_id" },
  );

  if (error) return await dbActionErr(error.message, "acknowledgeHomework");

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "homework.acknowledged",
    targetTable: "homework_submissions",
    targetId: null,
    metadata: { homework_id: homeworkId, student_profile_id: studentId },
  });
  return { ok: true };
}

/** Longest single report, and how far back one may start — mirrors the
 *  `absence_reports` check constraint and insert policy. */
const ABSENCE_MAX_DAYS = 60;
const ABSENCE_MAX_DAYS_BACK = 7;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function reportAbsence(
  studentId: string,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await requireParent();
  const supabase = await createClient();

  const startDate = String(formData.get("start_date") ?? "");
  const endDate = String(formData.get("end_date") ?? "") || startDate;
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500) || null;

  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoDate.test(startDate) || !isoDate.test(endDate)) return await actionError("date_required");
  const today = new Date().toISOString().slice(0, 10);
  if (
    endDate < startDate ||
    endDate > addDays(startDate, ABSENCE_MAX_DAYS) ||
    startDate < addDays(today, -ABSENCE_MAX_DAYS_BACK)
  ) {
    return await actionError("absence_dates_invalid");
  }

  const { data: link } = await supabase
    .from("parent_student_links")
    .select("id")
    .eq("parent_profile_id", ctx.parentProfileId)
    .eq("student_profile_id", studentId)
    .maybeSingle();
  if (!link) return await actionError("not_authorised");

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
  if (error) return await dbActionErr(error.message, "reportAbsence");

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "absence.reported",
    targetTable: "absence_reports",
    targetId: report.id,
    metadata: { student_profile_id: studentId, start_date: startDate, end_date: endDate },
  });
  revalidatePath(`/[locale]/parent/children/${studentId}`, "page");
  return { ok: true };
}

export async function withdrawAbsenceReport(
  studentId: string,
  reportId: string,
): Promise<ActionResult> {
  const ctx = await requireParent();
  const supabase = await createClient();

  // RLS limits this to the parent's own, not-yet-ended reports; an empty
  // result means the report was not theirs or is already over.
  const { data, error } = await supabase
    .from("absence_reports")
    .delete()
    .eq("id", reportId)
    .eq("student_profile_id", studentId)
    .select("id");
  if (error) return await dbActionErr(error.message, "withdrawAbsenceReport");
  if (!data?.length) return await actionError("not_allowed");

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "absence.withdrawn",
    targetTable: "absence_reports",
    targetId: reportId,
    metadata: { student_profile_id: studentId },
  });
  revalidatePath(`/[locale]/parent/children/${studentId}`, "page");
  return { ok: true };
}

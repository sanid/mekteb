import type { SupabaseClient } from "@supabase/supabase-js";

import { writeAuditLog } from "@/lib/audit";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import { studentLimitReached } from "@/lib/student-limit-data";
import type { Database } from "@/lib/supabase/types";

/**
 * Group capacity and the enrolment waitlist, shared by the admin portal and
 * `/api/v1/admin`. A full group refuses new enrolments in the database
 * (`app.check_group_capacity()` raises `group_full`); waitlisted requests
 * queue first come, first served.
 */

type Client = SupabaseClient<Database>;
type AdminCtx = { userId: string; mosqueId: string };

export type GroupWaitlist = {
  capacity: number | null;
  enrolled: number;
  waitlist: { id: string; child_name: string; parent_name: string; created_at: string }[];
};

export async function loadGroupWaitlist(supabase: Client, mosqueId: string, groupId: string): Promise<GroupWaitlist | null> {
  const [{ data: group }, { count }, { data: waitlist }] = await Promise.all([
    supabase.from("groups").select("capacity").eq("id", groupId).eq("mosque_id", mosqueId).maybeSingle(),
    supabase.from("group_enrollments").select("id", { count: "exact", head: true }).eq("group_id", groupId).eq("is_active", true),
    supabase
      .from("enrollment_requests")
      .select("id, child_name, parent_name, created_at")
      .eq("waitlist_group_id", groupId)
      .eq("status", "pending")
      .order("created_at"),
  ]);
  if (!group) return null;
  return { capacity: group.capacity, enrolled: count ?? 0, waitlist: waitlist ?? [] };
}

/** `null` removes the cap. */
export async function setGroupCapacityCore(
  supabase: Client,
  ctx: AdminCtx,
  groupId: string,
  capacity: number | null,
): Promise<ServiceResult> {
  if (capacity !== null && (!Number.isFinite(capacity) || capacity < 1)) return fail("missing_fields");
  const value = capacity === null ? null : Math.trunc(capacity);

  const { error } = await supabase
    .from("groups")
    .update({ capacity: value, updated_by: ctx.userId, updated_at: new Date().toISOString() })
    .eq("id", groupId)
    .eq("mosque_id", ctx.mosqueId);
  if (error) return failDb(error.message);
  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "group.capacity_set",
    targetTable: "groups",
    targetId: groupId,
    metadata: { capacity: value },
  });
  return succeed();
}

/** Puts a request on a group's waitlist, or takes it off with `null`. */
export async function setWaitlistGroupCore(
  supabase: Client,
  ctx: AdminCtx,
  requestId: string,
  groupId: string | null,
): Promise<ServiceResult> {
  const { error } = await supabase
    .from("enrollment_requests")
    .update({ waitlist_group_id: groupId, updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("mosque_id", ctx.mosqueId);
  if (error) return failDb(error.message);
  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "enrollment.waitlisted",
    targetTable: "enrollment_requests",
    targetId: requestId,
    metadata: { group_id: groupId },
  });
  return succeed();
}

/**
 * Takes a waitlisted request into the group: creates the child as a student
 * (no login yet, like "Add student"), enrols them — the capacity trigger
 * refuses if the group is still full — and marks the request approved. The
 * parent account is still created by hand from the request.
 */
export async function promoteFromWaitlistCore(
  supabase: Client,
  ctx: AdminCtx,
  groupId: string,
  requestId: string,
): Promise<ServiceResult<{ studentProfileId: string }>> {
  const { data: request } = await supabase
    .from("enrollment_requests")
    .select("id, child_name, status, waitlist_group_id")
    .eq("id", requestId)
    .eq("mosque_id", ctx.mosqueId)
    .maybeSingle();
  if (!request || request.status !== "pending" || request.waitlist_group_id !== groupId) {
    return fail("request_not_found_or_processed");
  }

  if (await studentLimitReached(ctx.mosqueId)) return fail("student_limit_reached");

  const { data: student, error: studentErr } = await supabase
    .from("student_profiles")
    .insert({ mosque_id: ctx.mosqueId, full_name: request.child_name, created_by: ctx.userId, updated_by: ctx.userId })
    .select("id")
    .single();
  if (studentErr || !student) return failDb(studentErr?.message);

  const { error: enrollErr } = await supabase.from("group_enrollments").insert({
    mosque_id: ctx.mosqueId,
    group_id: groupId,
    student_profile_id: student.id,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });
  if (enrollErr) {
    await supabase.from("student_profiles").delete().eq("id", student.id);
    return failDb(enrollErr.message);
  }

  await supabase
    .from("enrollment_requests")
    .update({ status: "approved", reviewed_by: ctx.userId, reviewed_at: new Date().toISOString() })
    .eq("id", requestId);

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "enrollment.promoted_from_waitlist",
    targetTable: "enrollment_requests",
    targetId: requestId,
    metadata: { group_id: groupId, student_profile_id: student.id },
  });
  return succeed({ studentProfileId: student.id });
}

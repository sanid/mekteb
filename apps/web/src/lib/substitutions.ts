import type { SupabaseClient } from "@supabase/supabase-js";

import { writeAuditLog } from "@/lib/audit";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

/**
 * Substitute-teacher handover, shared by the teacher portal's actions and
 * `/api/v1/teacher/groups/[id]/substitution`.
 *
 * Every function takes the service-role client: `teacher_group_links` is
 * admin-write under RLS, so the checks in here are the authorisation. Only
 * the group's regular teachers may hand it over or end a substitution — a
 * substitute cannot pass the group on.
 */

type Admin = SupabaseClient<Database>;
type TeacherCtx = { userId: string; mosqueId: string; teacherProfileId: string };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

async function isRegularTeacher(admin: Admin, teacherProfileId: string, groupId: string): Promise<boolean> {
  const { data } = await admin
    .from("teacher_group_links")
    .select("id")
    .eq("teacher_profile_id", teacherProfileId)
    .eq("group_id", groupId)
    .eq("is_active", true)
    .is("substitute_until", null)
    .maybeSingle();
  return Boolean(data);
}

export type HandoverInput = {
  substituteId: string;
  from: string;
  until: string;
  note: string | null;
};

export async function handOverGroupCore(
  admin: Admin,
  ctx: TeacherCtx,
  groupId: string,
  input: HandoverInput,
): Promise<ServiceResult> {
  const note = input.note?.trim().slice(0, 1000) || null;
  if (!input.substituteId) return fail("no_teacher_selected");
  if (!ISO_DATE.test(input.from) || !ISO_DATE.test(input.until) || input.until < input.from) {
    return fail("substitute_dates_invalid");
  }
  if (input.substituteId === ctx.teacherProfileId) return fail("not_allowed");
  if (!(await isRegularTeacher(admin, ctx.teacherProfileId, groupId))) return fail("not_authorised_for_group");

  const { data: colleague } = await admin
    .from("teacher_profiles")
    .select("id")
    .eq("id", input.substituteId)
    .eq("mosque_id", ctx.mosqueId)
    .eq("is_active", true)
    .maybeSingle();
  if (!colleague) return fail("teacher_not_found");

  const { data: existing } = await admin
    .from("teacher_group_links")
    .select("id, substitute_until")
    .eq("teacher_profile_id", input.substituteId)
    .eq("group_id", groupId)
    .maybeSingle();
  if (existing && !existing.substitute_until) return fail("already_linked");

  const row = {
    mosque_id: ctx.mosqueId,
    teacher_profile_id: input.substituteId,
    group_id: groupId,
    substitute_from: input.from,
    substitute_until: input.until,
    handover_note: note,
    handed_over_by: ctx.userId,
    updated_by: ctx.userId,
  };
  const { error } = existing
    ? await admin.from("teacher_group_links").update(row).eq("id", existing.id)
    : await admin.from("teacher_group_links").insert({ ...row, created_by: ctx.userId });
  if (error) {
    if (/teacher_group_links_substitute_range/.test(error.message)) return fail("substitute_dates_invalid");
    return failDb(error.message);
  }

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "group.handed_over",
    targetTable: "teacher_group_links",
    targetId: null,
    metadata: { group_id: groupId, substitute_teacher_profile_id: input.substituteId, from: input.from, until: input.until },
  });
  return succeed();
}

/** Ends (removes) a substitution of this group early. */
export async function endSubstitutionCore(
  admin: Admin,
  ctx: TeacherCtx,
  groupId: string,
  linkId: string,
): Promise<ServiceResult> {
  if (!(await isRegularTeacher(admin, ctx.teacherProfileId, groupId))) return fail("not_authorised_for_group");

  const { error } = await admin
    .from("teacher_group_links")
    .delete()
    .eq("id", linkId)
    .eq("group_id", groupId)
    .not("substitute_until", "is", null);
  if (error) return failDb(error.message);

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "group.substitution_ended",
    targetTable: "teacher_group_links",
    targetId: linkId,
    metadata: { group_id: groupId },
  });
  return succeed();
}

export type SubstitutionPanel = {
  /** False for a substitute: they see the group but cannot hand it on. */
  canHandOver: boolean;
  /** Current and upcoming substitutions of this group. */
  substitutions: { id: string; teacherProfileId: string; teacherName: string; from: string; until: string; note: string | null }[];
  /** Active colleagues who are not already regular teachers of the group. */
  candidates: { id: string; name: string }[];
};

export async function loadSubstitutionPanel(
  admin: Admin,
  ctx: Pick<TeacherCtx, "mosqueId" | "teacherProfileId">,
  groupId: string,
  today = new Date().toISOString().slice(0, 10),
): Promise<SubstitutionPanel> {
  const [{ data: colleagues }, { data: links }] = await Promise.all([
    admin
      .from("teacher_profiles")
      .select("id, profiles(full_name, display_name)")
      .eq("mosque_id", ctx.mosqueId)
      .eq("is_active", true)
      .neq("id", ctx.teacherProfileId),
    admin
      .from("teacher_group_links")
      .select("id, teacher_profile_id, substitute_from, substitute_until, handover_note")
      .eq("group_id", groupId),
  ]);
  const nameOf = new Map(
    (colleagues ?? []).map((c) => {
      const p = c.profiles as { full_name: string | null; display_name: string | null } | null;
      return [c.id, p?.display_name ?? p?.full_name ?? "—"];
    }),
  );
  const regular = new Set((links ?? []).filter((l) => !l.substitute_until).map((l) => l.teacher_profile_id));
  return {
    canHandOver: regular.has(ctx.teacherProfileId),
    substitutions: (links ?? [])
      .filter((l) => l.substitute_until && l.substitute_until >= today)
      .map((l) => ({
        id: l.id,
        teacherProfileId: l.teacher_profile_id,
        teacherName: nameOf.get(l.teacher_profile_id) ?? "—",
        from: l.substitute_from!,
        until: l.substitute_until!,
        note: l.handover_note,
      })),
    candidates: (colleagues ?? [])
      .filter((c) => !regular.has(c.id))
      .map((c) => ({ id: c.id, name: nameOf.get(c.id) ?? "—" })),
  };
}

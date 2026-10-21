import {
  assertGroupInMosque,
  createSupabaseForUser,
  requireApiAdmin,
  requireApiTeacher,
} from "@/app/api/v1/helpers/api-auth";
import { forbidden, unauthorized } from "@/app/api/v1/helpers/response";
import { linkInForce } from "@/lib/teacher-links";

type Client = ReturnType<typeof createSupabaseForUser>;

export type TeacherGroupLink = {
  id: string;
  substitute_from: string | null;
  substitute_until: string | null;
  handover_note: string | null;
};

export { linkInForce };

/**
 * The teacher's link to `groupId`, if it currently grants access.
 *
 * `is_active` is kept in step with substitution dates by a trigger and the
 * daily `refresh_substitutions()` job, but that job can lag by up to a day,
 * so the date range is checked here as well — the same rule the web pages
 * apply.
 */
export async function teacherGroupLink(
  supabase: Client,
  teacherProfileId: string,
  groupId: string,
): Promise<TeacherGroupLink | null> {
  const { data } = await supabase
    .from("teacher_group_links")
    .select("id, substitute_from, substitute_until, handover_note")
    .eq("teacher_profile_id", teacherProfileId)
    .eq("group_id", groupId)
    .eq("is_active", true)
    .maybeSingle();
  return data && linkInForce(data) ? data : null;
}

export async function isTeacherOfGroup(
  supabase: Client,
  teacherProfileId: string,
  groupId: string,
): Promise<boolean> {
  return Boolean(await teacherGroupLink(supabase, teacherProfileId, groupId));
}

export type GroupStaffContext = {
  userId: string;
  mosqueId: string;
  /** Set when the caller is acting as one of the group's teachers. */
  teacherProfileId: string | null;
  supabase: Client;
};

/**
 * Admits a mosque admin for any group of their mosque, or a teacher whose
 * link to the group is in force. Returns the response to send otherwise.
 */
export async function requireGroupStaff(
  request: Request,
  groupId: string,
): Promise<{ ok: true; ctx: GroupStaffContext } | { ok: false; response: Response }> {
  const supabase = createSupabaseForUser(request);
  const denied = { ok: false as const, response: forbidden("Not authorized for this group") };

  const adminCtx = await requireApiAdmin(request);
  if (adminCtx) {
    if (!(await assertGroupInMosque(request, groupId, adminCtx.mosqueId))) return denied;
    return { ok: true, ctx: { userId: adminCtx.userId, mosqueId: adminCtx.mosqueId, teacherProfileId: null, supabase } };
  }

  const teacherCtx = await requireApiTeacher(request);
  if (!teacherCtx) return { ok: false, response: unauthorized() };
  if (!(await assertGroupInMosque(request, groupId, teacherCtx.mosqueId))) return denied;
  if (!(await isTeacherOfGroup(supabase, teacherCtx.teacherProfileId, groupId))) return denied;
  return {
    ok: true,
    ctx: { userId: teacherCtx.userId, mosqueId: teacherCtx.mosqueId, teacherProfileId: teacherCtx.teacherProfileId, supabase },
  };
}

import { NextRequest } from "next/server";

import {
  requireApiStudent,
  createSupabaseForUser,
} from "@/app/api/v1/helpers/api-auth";
import { ok, dbErr, unauthorized } from "@/app/api/v1/helpers/response";

/**
 * The student's group channels (read-only): latest posts per enrolled group,
 * with `isNew` relative to the previous visit. Calling it records the visit.
 */
export async function GET(request: NextRequest) {
  const ctx = await requireApiStudent(request);
  if (!ctx) return unauthorized();

  const supabase = await createSupabaseForUser(request);

  const [{ data: enrollments }, { data: reads }] = await Promise.all([
    supabase
      .from("group_enrollments")
      .select("group_id, groups(name)")
      .eq("student_profile_id", ctx.studentProfileId)
      .eq("mosque_id", ctx.mosqueId)
      .eq("is_active", true),
    supabase.from("group_channel_reads").select("group_id, last_read_at").eq("profile_id", ctx.userId),
  ]);
  const groupIds = (enrollments ?? []).map((e) => e.group_id);
  if (groupIds.length === 0) return ok([]);
  const lastRead = new Map((reads ?? []).map((r) => [r.group_id, r.last_read_at]));

  const { data: posts, error } = await supabase
    .from("group_channel_posts")
    .select("id, group_id, author_name, body, link_url, created_at, edited_at")
    .in("group_id", groupIds)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return dbErr(error.message);

  await supabase.from("group_channel_reads").upsert(
    groupIds.map((group_id) => ({ profile_id: ctx.userId, group_id, mosque_id: ctx.mosqueId, last_read_at: new Date().toISOString() })),
    { onConflict: "profile_id,group_id" },
  );

  return ok(
    (enrollments ?? []).map((e) => ({
      groupId: e.group_id,
      groupName: (e.groups as { name: string } | null)?.name ?? null,
      posts: (posts ?? [])
        .filter((p) => p.group_id === e.group_id)
        .map((p) => ({
          id: p.id,
          author: p.author_name,
          body: p.body,
          linkUrl: p.link_url,
          createdAt: p.created_at,
          editedAt: p.edited_at,
          isNew: lastRead.has(e.group_id) ? p.created_at > lastRead.get(e.group_id)! : true,
        })),
    })),
  );
}

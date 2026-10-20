"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { createClient } from "@/lib/supabase/server";

/**
 * Group channel posts. Only the group's teachers and admins can write; RLS
 * on `group_channel_posts` enforces it, these shape and validate the input.
 */

function readPost(formData: FormData): { body: string; link_url: string | null } | null {
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const link = String(formData.get("link_url") ?? "").trim();
  if (!body) return null;
  if (link && !/^https?:\/\/\S+$/i.test(link)) return null;
  return { body, link_url: link || null };
}

export async function postToChannel(groupId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const post = readPost(formData);
  if (!post) return await actionError("message_empty");

  const supabase = await createClient();
  const { data: group } = await supabase.from("groups").select("mosque_id").eq("id", groupId).maybeSingle();
  if (!group) return await actionError("group_not_found");

  const { data, error } = await supabase
    .from("group_channel_posts")
    .insert({ ...post, mosque_id: group.mosque_id, group_id: groupId, author_id: user.userId, created_by: user.userId })
    .select("id")
    .single();
  if (error) return await dbActionErr(error.message, "postToChannel");

  await writeAuditLog({
    mosqueId: group.mosque_id, actorUserId: user.userId,
    action: "group_channel.posted", targetTable: "group_channel_posts", targetId: data.id,
    metadata: { group_id: groupId },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function editChannelPost(postId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const post = readPost(formData);
  if (!post) return await actionError("message_empty");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_channel_posts")
    .update({ ...post, updated_by: user.userId })
    .eq("id", postId)
    .select("id");
  if (error) return await dbActionErr(error.message, "editChannelPost");
  if (!data?.length) return await actionError("not_allowed");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteChannelPost(postId: string): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("group_channel_posts").delete().eq("id", postId).select("id");
  if (error) return await dbActionErr(error.message, "deleteChannelPost");
  if (!data?.length) return await actionError("not_allowed");
  revalidatePath("/", "layout");
  return { ok: true };
}

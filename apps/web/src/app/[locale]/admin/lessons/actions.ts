"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

export async function createTopic(formData: FormData) {
  const ctx = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!title) return;

  const supabase = await createClient();
  const { data: maxTopic } = await supabase
    .from("topics")
    .select("sort_order")
    .eq("mosque_id", ctx.mosqueId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  await supabase.from("topics").insert({
    mosque_id: ctx.mosqueId,
    title,
    description,
    sort_order: (maxTopic?.sort_order ?? -1) + 1,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });
  revalidatePath("/", "layout");
}

export async function deleteTopic(formData: FormData) {
  const ctx = await requireAdmin();
  const topicId = String(formData.get("topic_id") ?? "").trim();
  if (!topicId) return;

  const supabase = await createClient();
  await supabase
    .from("topics")
    .delete()
    .eq("id", topicId)
    .eq("mosque_id", ctx.mosqueId);
  revalidatePath("/", "layout");
}

export async function reorderTopics(itemIds: string[]) {
  const ctx = await requireAdmin();
  const supabase = await createClient();

  for (let i = 0; i < itemIds.length; i++) {
    await supabase
      .from("topics")
      .update({ sort_order: i, updated_by: ctx.userId })
      .eq("id", itemIds[i])
      .eq("mosque_id", ctx.mosqueId);
  }
  revalidatePath("/", "layout");
}

export async function createLesson(formData: FormData) {
  const ctx = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const rawBody = String(formData.get("body") ?? "").trim();
  let body: unknown = null;
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody);
      if (Array.isArray(parsed) && parsed.length > 0) {
        body = parsed;
      }
    } catch {
      body = null;
    }
  }
  const topic_id = String(formData.get("topic_id") ?? "").trim() || null;
  if (!title) return;

  const supabase = await createClient();

  let query = supabase
    .from("lessons")
    .select("sort_order")
    .eq("mosque_id", ctx.mosqueId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (topic_id) {
    query = query.eq("topic_id", topic_id);
  } else {
    query = query.is("topic_id", null);
  }

  const { data: maxLesson } = await query.maybeSingle();

  await supabase.from("lessons").insert({
    mosque_id: ctx.mosqueId,
    topic_id,
    title,
    body: body as Json,
    sort_order: (maxLesson?.sort_order ?? -1) + 1,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });
  revalidatePath("/", "layout");
}

export async function reorderLessons(itemIds: string[]) {
  const ctx = await requireAdmin();
  const supabase = await createClient();

  for (let i = 0; i < itemIds.length; i++) {
    await supabase
      .from("lessons")
      .update({ sort_order: i, updated_by: ctx.userId })
      .eq("id", itemIds[i])
      .eq("mosque_id", ctx.mosqueId);
  }
  revalidatePath("/", "layout");
}

export async function resetCurriculumAction() {
  const ctx = await requireAdmin();
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();

  // Start over: drop every topic and lesson of this mosque (dependent rows
  // cascade), then install the default Ilmihal curriculum again.
  await admin.from("lessons").delete().eq("mosque_id", ctx.mosqueId);
  await admin.from("topics").delete().eq("mosque_id", ctx.mosqueId);

  const { error } = await admin.rpc("install_default_curriculum", {
    p_mosque_id: ctx.mosqueId,
    p_actor: ctx.userId,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/", "layout");
}

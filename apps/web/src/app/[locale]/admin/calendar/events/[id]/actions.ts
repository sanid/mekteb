"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { createClient } from "@/lib/supabase/server";

export async function addVolunteerSlot(eventId: string, formData: FormData): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const capacity = Math.min(500, Math.max(1, Math.trunc(Number(formData.get("capacity") ?? 1)) || 1));
  if (!title) return await actionError("title_required");

  const supabase = await createClient();
  const { error } = await supabase.from("event_volunteer_slots").insert({
    mosque_id: ctx.mosqueId,
    event_id: eventId,
    title,
    capacity,
    sort_order: Date.now() % 1_000_000,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });
  if (error) return await dbActionErr(error.message, "addVolunteerSlot");
  await writeAuditLog({
    mosqueId: ctx.mosqueId, actorUserId: ctx.userId,
    action: "event.slot_added", targetTable: "event_volunteer_slots", targetId: null,
    metadata: { event_id: eventId, title, capacity },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteVolunteerSlot(slotId: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("event_volunteer_slots")
    .delete()
    .eq("id", slotId)
    .eq("mosque_id", ctx.mosqueId);
  if (error) return await dbActionErr(error.message, "deleteVolunteerSlot");
  await writeAuditLog({
    mosqueId: ctx.mosqueId, actorUserId: ctx.userId,
    action: "event.slot_deleted", targetTable: "event_volunteer_slots", targetId: slotId,
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

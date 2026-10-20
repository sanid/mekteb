"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { createClient } from "@/lib/supabase/server";

/**
 * RSVP and volunteer actions shared by every portal's event page. Visibility
 * and permissions are enforced by RLS on the event tables (an event the user
 * cannot see cannot be answered); these only shape the input.
 */

export async function rsvpToEvent(eventId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const response = String(formData.get("response") ?? "");
  if (response !== "yes" && response !== "no" && response !== "maybe") return await actionError("missing_fields");
  const guests = response === "no" ? 0 : Math.min(20, Math.max(0, Math.trunc(Number(formData.get("guests") ?? 0)) || 0));
  const note = String(formData.get("note") ?? "").trim().slice(0, 300) || null;

  const supabase = await createClient();
  const { data: event } = await supabase.from("calendar_events").select("mosque_id").eq("id", eventId).maybeSingle();
  if (!event) return await actionError("not_allowed");

  const { error } = await supabase.from("event_rsvps").upsert(
    { mosque_id: event.mosque_id, event_id: eventId, profile_id: user.userId, response, guests, note, updated_by: user.userId },
    { onConflict: "event_id,profile_id" },
  );
  if (error) return await dbActionErr(error.message, "rsvpToEvent");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleVolunteer(slotId: string, join: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();

  if (!join) {
    const { error } = await supabase
      .from("event_volunteer_signups")
      .delete()
      .eq("slot_id", slotId)
      .eq("profile_id", user.userId);
    if (error) return await dbActionErr(error.message, "toggleVolunteer");
  } else {
    const { data: slot } = await supabase.from("event_volunteer_slots").select("mosque_id").eq("id", slotId).maybeSingle();
    if (!slot) return await actionError("not_allowed");
    const { error } = await supabase
      .from("event_volunteer_signups")
      .insert({ mosque_id: slot.mosque_id, slot_id: slotId, profile_id: user.userId, updated_by: user.userId });
    if (error && error.code !== "23505") return await dbActionErr(error.message, "toggleVolunteer");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { rsvpToEventCore, setVolunteerCore } from "@/lib/events";
import { serviceActionError } from "@/lib/service-action";
import { createClient } from "@/lib/supabase/server";

/**
 * RSVP and volunteer actions shared by every portal's event page. Visibility
 * and permissions are enforced by RLS on the event tables (an event the user
 * cannot see cannot be answered); these only shape the input.
 */

export async function rsvpToEvent(eventId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const failure = await serviceActionError(
    await rsvpToEventCore(await createClient(), user.userId, eventId, {
      response: String(formData.get("response") ?? ""),
      guests: Number(formData.get("guests") ?? 0),
      note: String(formData.get("note") ?? ""),
    }),
    "rsvpToEvent",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleVolunteer(slotId: string, join: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const failure = await serviceActionError(
    await setVolunteerCore(await createClient(), user.userId, slotId, join),
    "toggleVolunteer",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

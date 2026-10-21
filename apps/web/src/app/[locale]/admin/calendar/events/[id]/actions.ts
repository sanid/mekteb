"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { addVolunteerSlotCore, deleteVolunteerSlotCore } from "@/lib/events";
import { serviceActionError } from "@/lib/service-action";
import { createClient } from "@/lib/supabase/server";

export async function addVolunteerSlot(eventId: string, formData: FormData): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const failure = await serviceActionError(
    await addVolunteerSlotCore(await createClient(), ctx, eventId, {
      title: String(formData.get("title") ?? ""),
      capacity: Number(formData.get("capacity") ?? 1),
    }),
    "addVolunteerSlot",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteVolunteerSlot(slotId: string): Promise<ActionResult> {
  const ctx = await requireAdmin();
  const failure = await serviceActionError(
    await deleteVolunteerSlotCore(await createClient(), ctx, slotId),
    "deleteVolunteerSlot",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

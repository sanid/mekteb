"use server";

import { revalidatePath } from "next/cache";

import { requireStudent } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { logPracticeCore, markAyahRevisedCore } from "@/lib/hifz-data";
import { serviceActionError } from "@/lib/service-action";
import { createClient } from "@/lib/supabase/server";

/** "I practised today" — idempotent, one entry per day. */
export async function logPracticeToday(): Promise<ActionResult> {
  const ctx = await requireStudent();
  const failure = await serviceActionError(await logPracticeCore(await createClient(), ctx), "logPracticeToday");
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Marks a saved ayah as revised: schedules the next review and counts as practice. */
export async function markAyahRevised(savedAyahId: string): Promise<ActionResult> {
  const ctx = await requireStudent();
  const failure = await serviceActionError(
    await markAyahRevisedCore(await createClient(), ctx, savedAyahId),
    "markAyahRevised",
  );
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}

import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/cron-auth";
import { log } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Afternoon reminders (Vercel cron, see vercel.json): homework due and exams
 * tomorrow; on Sundays also the weekly parent digest. Both database functions
 * are idempotent, so a retried or doubled invocation sends nothing twice.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: reminders, error } = await admin.rpc("send_due_reminders");
  if (error) {
    log.error("[cron/reminders] send_due_reminders failed", { error: error.message });
    return NextResponse.json({ error: "send_due_reminders failed" }, { status: 500 });
  }

  let digests: number | null = null;
  const force = new URL(request.url).searchParams.get("digest") === "1";
  if (force || new Date().getUTCDay() === 0) {
    const { data, error: digestError } = await admin.rpc("send_weekly_digest");
    if (digestError) {
      log.error("[cron/reminders] send_weekly_digest failed", { error: digestError.message });
      return NextResponse.json({ error: "send_weekly_digest failed" }, { status: 500 });
    }
    digests = data;
  }

  return NextResponse.json({ ok: true, reminders, digests });
}

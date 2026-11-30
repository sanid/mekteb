import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/cron-auth";
import { log } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Daily housekeeping (Vercel cron, see vercel.json):
 *  - switch substitute-teacher links on and off as their date ranges begin
 *    and end (`refresh_substitutions`).
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: substitutions, error } = await admin.rpc("refresh_substitutions");
  if (error) {
    log.error("[cron/daily] refresh_substitutions failed", { error: error.message });
    return NextResponse.json({ error: "refresh_substitutions failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, substitutions });
}

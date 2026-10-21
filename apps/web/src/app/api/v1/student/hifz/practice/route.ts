import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiStudent } from "@/app/api/v1/helpers/api-auth";
import { requireApiPlugin } from "@/app/api/v1/helpers/plugins";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { logPracticeCore } from "@/lib/hifz-data";

/** "I practised today" — idempotent, one entry per day. */
export async function POST(request: NextRequest) {
  const ctx = await requireApiStudent(request);
  if (!ctx) return unauthorized();
  const gate = await requireApiPlugin(request, ctx.mosqueId, "quran_hifz");
  if (gate) return gate;
  return serviceResponse(await logPracticeCore(createSupabaseForUser(request), ctx));
}

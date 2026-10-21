import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { setWaitlistGroupCore } from "@/lib/waitlist";

const putSchema = z.object({ group_id: z.string().nullable() });

/** Queues the request for a group (`group_id`), or removes it from the waitlist (`null`). */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id } = await params;
  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;
  return serviceResponse(await setWaitlistGroupCore(createSupabaseForUser(request), ctx, id, parsed.data.group_id));
}

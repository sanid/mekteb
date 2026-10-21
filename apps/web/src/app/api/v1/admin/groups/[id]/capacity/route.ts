import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { setGroupCapacityCore } from "@/lib/waitlist";

const putSchema = z.object({ capacity: z.number().nullable() });

/** Sets the group's seat limit; `null` removes it. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id: groupId } = await params;
  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;
  return serviceResponse(await setGroupCapacityCore(createSupabaseForUser(request), ctx, groupId, parsed.data.capacity));
}

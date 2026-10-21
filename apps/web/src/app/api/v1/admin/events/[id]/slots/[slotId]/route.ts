import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { deleteVolunteerSlotCore } from "@/lib/events";

/** Removes a volunteer task and its sign-ups. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; slotId: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { slotId } = await params;
  return serviceResponse(await deleteVolunteerSlotCore(createSupabaseForUser(request), ctx, slotId));
}

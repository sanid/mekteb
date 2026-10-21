import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { setVolunteerCore } from "@/lib/events";

type Params = { params: Promise<{ id: string; slotId: string }> };

/** Volunteers for the task. Fails with `slot_full` when it has no places left. */
export async function POST(request: NextRequest, { params }: Params) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { slotId } = await params;
  return serviceResponse(await setVolunteerCore(createSupabaseForUser(request), member.userId, slotId, true));
}

/** Withdraws from the task. */
export async function DELETE(request: NextRequest, { params }: Params) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { slotId } = await params;
  return serviceResponse(await setVolunteerCore(createSupabaseForUser(request), member.userId, slotId, false));
}

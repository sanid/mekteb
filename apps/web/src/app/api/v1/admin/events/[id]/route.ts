import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { notFound, okNoStore, unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { deleteCalendarEventCore, loadEventAttendance } from "@/lib/events";

type Params = { params: Promise<{ id: string }> };

/** Who answered the event's RSVP (and the headcount), and who volunteered for what. */
export async function GET(request: NextRequest, { params }: Params) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id } = await params;
  const attendance = await loadEventAttendance(createSupabaseForUser(request), ctx.mosqueId, id);
  return attendance ? okNoStore(attendance) : notFound("Event not found");
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id } = await params;
  return serviceResponse(await deleteCalendarEventCore(createSupabaseForUser(request), ctx, id));
}

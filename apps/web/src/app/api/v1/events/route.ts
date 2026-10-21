import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { okNoStore, unauthorized } from "@/app/api/v1/helpers/response";
import { listUpcomingEvents } from "@/lib/events";

/** Upcoming mosque events the caller can see (RLS: visibility by role), with their own RSVP. */
export async function GET(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  return okNoStore(await listUpcomingEvents(createSupabaseForUser(request), member.userId));
}

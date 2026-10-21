import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { notFound, ok, unauthorized } from "@/app/api/v1/helpers/response";
import { loadGroupWaitlist } from "@/lib/waitlist";

/** The group's capacity, current enrolment and its waitlist in queue order. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id: groupId } = await params;
  const waitlist = await loadGroupWaitlist(createSupabaseForUser(request), ctx.mosqueId, groupId);
  return waitlist ? ok(waitlist) : notFound("Group not found");
}

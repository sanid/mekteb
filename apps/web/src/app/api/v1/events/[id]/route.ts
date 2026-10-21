import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { notFound, okNoStore, unauthorized } from "@/app/api/v1/helpers/response";
import { loadEventDetail } from "@/lib/events";

/** One event with the caller's RSVP and the volunteer tasks (taken / capacity / joined). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { id } = await params;
  const detail = await loadEventDetail(createSupabaseForUser(request), member.userId, id);
  return detail ? okNoStore(detail) : notFound("Event not found");
}

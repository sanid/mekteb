import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { rsvpToEventCore } from "@/lib/events";

const putSchema = z.object({
  response: z.enum(["yes", "no", "maybe"]),
  /** Extra people coming along, 0–20; ignored when declining. */
  guests: z.number().nullable().optional(),
  note: z.string().nullable().optional(),
});

/** Answers (or changes the answer to) an event's RSVP. Fails with `rsvp_closed` if it takes none. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { id } = await params;
  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;
  return serviceResponse(await rsvpToEventCore(createSupabaseForUser(request), member.userId, id, parsed.data));
}

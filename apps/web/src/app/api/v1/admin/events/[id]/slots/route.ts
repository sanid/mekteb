import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { addVolunteerSlotCore } from "@/lib/events";

const postSchema = z.object({ title: z.string(), capacity: z.number().nullable().optional() });

/** Adds a volunteer task (title up to 120 chars, 1–500 places). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id } = await params;
  const parsed = await parseJson(request, postSchema);
  if (!parsed.ok) return parsed.response;
  return serviceResponse(await addVolunteerSlotCore(createSupabaseForUser(request), ctx, id, parsed.data), { status: 201 });
}

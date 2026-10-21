import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { createCalendarEventCore } from "@/lib/events";

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);

const postSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: time,
  end_time: time,
  /** `all`, or comma-separated roles such as `teacher,parent`. */
  visibility: z.string().trim().default("all"),
  location: z.string().nullable().optional(),
  rsvp_enabled: z.boolean().default(false),
  announce: z.boolean().default(false),
  slots: z.array(z.object({ title: z.string(), capacity: z.number().nullable().optional() })).max(30).default([]),
});

/** Creates a calendar event, optionally taking RSVPs and with volunteer tasks. */
export async function POST(request: NextRequest) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const parsed = await parseJson(request, postSchema);
  if (!parsed.ok) return parsed.response;
  return serviceResponse(await createCalendarEventCore(createSupabaseForUser(request), ctx, parsed.data), { status: 201 });
}

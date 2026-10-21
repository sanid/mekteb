import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { promoteFromWaitlistCore } from "@/lib/waitlist";

/**
 * Takes a waitlisted request into the group: creates the child as a student
 * without a login and enrols them. Fails with `group_full` while the group
 * is at capacity, `student_limit_reached` at the plan's limit.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; requestId: string }> }) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();
  const { id: groupId, requestId } = await params;
  return serviceResponse(await promoteFromWaitlistCore(createSupabaseForUser(request), ctx, groupId, requestId), { status: 201 });
}

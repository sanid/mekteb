import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiStudent } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { markAyahRevisedCore } from "@/lib/hifz-data";

/**
 * Marks a bookmarked ayah as revised: schedules its next review (1, 3, 7,
 * 14, 30, then 60 days) and counts as today's practice.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiStudent(request);
  if (!ctx) return unauthorized();
  const { id } = await params;
  return serviceResponse(await markAyahRevisedCore(createSupabaseForUser(request), ctx, id));
}

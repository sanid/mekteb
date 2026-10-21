import { NextRequest } from "next/server";

import { createSupabaseAdmin, requireApiTeacher } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { endSubstitutionCore } from "@/lib/substitutions";

/** Ends a substitution of this group early (regular teachers only). */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; linkId: string }> },
) {
  const ctx = await requireApiTeacher(request);
  if (!ctx) return unauthorized();
  const { id: groupId, linkId } = await params;
  return serviceResponse(await endSubstitutionCore(createSupabaseAdmin(), ctx, groupId, linkId));
}

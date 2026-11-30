import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { dbErr, notFound } from "@/app/api/v1/helpers/response";
import { parseQuery } from "@/app/api/v1/helpers/validate";
import { routing } from "@/i18n/routing";
import { getPublicLibrary, PUBLIC_CACHE } from "@/lib/public-curriculum";

const querySchema = z.object({
  locale: z.enum(routing.locales).optional(),
});

/**
 * The Ilmihal for readers without an account: topics with lesson titles.
 * No login, no mosque — the content is the global default curriculum.
 * Lessons fall back to the German original where a language is missing.
 */
export async function GET(request: NextRequest) {
  const parsed = parseQuery(request, querySchema);
  if (!parsed.ok) return parsed.response;
  const locale = parsed.data.locale ?? "de";

  let topics;
  try {
    topics = await getPublicLibrary(locale);
  } catch (e) {
    return dbErr(e instanceof Error ? e.message : undefined, 500);
  }
  if (!topics) return notFound("Library not found.");

  return NextResponse.json({ ok: true, data: topics }, { headers: { "Cache-Control": PUBLIC_CACHE } });
}

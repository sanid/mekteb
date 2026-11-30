"use server";

import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { createClient } from "@/lib/supabase/server";
import { setActiveMosqueCookie } from "@/lib/mosque-session";

const PORTALS = ["admin", "teacher", "examiner", "parent"] as const;
type Portal = (typeof PORTALS)[number];

const PORTAL_ROLES: Record<Portal, string[]> = {
  admin: ["mosque_admin"],
  teacher: ["teacher", "assistant"],
  examiner: ["examiner"],
  parent: ["parent"],
};

/**
 * Makes `mosqueId` the active mosque for a user who holds `portal`'s role
 * there, then reloads that portal. The cookie is only a preference — every
 * guard re-checks the membership (`chooseMosque`) — but it is still only set
 * for a mosque the user actually belongs to.
 */
export async function switchActiveMosque(mosqueId: string, portal: string): Promise<void> {
  const locale = await getLocale();
  if (!(PORTALS as readonly string[]).includes(portal)) redirect(`/${locale}/no-access`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);

  const { data: membership } = await supabase
    .from("memberships")
    .select("id")
    .eq("user_id", user.id)
    .eq("mosque_id", mosqueId)
    .in("role", PORTAL_ROLES[portal as Portal] as never)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (!membership) redirect(`/${locale}/no-access`);

  await setActiveMosqueCookie(mosqueId);
  redirect(`/${locale}/${portal}`);
}

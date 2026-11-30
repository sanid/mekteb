"use server";

import { isLocale } from "@mekteb/i18n";

import { createClient } from "@/lib/supabase/server";

/**
 * Remembers the language a signed-in user picked in the language switcher,
 * so emails (sent from a cron, with no request to read it from) use it too.
 * Signed-out visitors and unknown codes are ignored.
 */
export async function rememberLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("profiles").update({ locale }).eq("id", user.id);
}

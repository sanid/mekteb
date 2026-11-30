"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";
import { ChangeEvent, useTransition } from "react";

import { rememberLocale } from "@/lib/locale-actions";

const LANGUAGES = [
  { code: "de", label: "Deutsch" },
  { code: "en", label: "English" },
  { code: "bs", label: "Bosanski" },
  { code: "tr", label: "Türkçe" },
];

export default function LanguageSwitcher({
  fullReload = false,
  locales,
}: {
  fullReload?: boolean;
  /** Restrict the options; defaults to every supported language. */
  locales?: string[];
}) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const onSelectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextLocale = event.target.value;
    startTransition(async () => {
      // Saved before navigating so a full reload cannot cancel the request;
      // a failure only means emails keep the old language.
      await rememberLocale(nextLocale).catch(() => {});
      if (fullReload) {
        // A full page load on purpose (`fullReload`): the caller needs the
        // server to render the new language from scratch.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/${nextLocale}${pathname === "/" ? "" : pathname}`);
        return;
      }
      router.replace(pathname, { locale: nextLocale });
    });
  };

  return (
    <select
      defaultValue={locale}
      disabled={isPending}
      onChange={onSelectChange}
      className="h-8 w-full bg-card hover:bg-surface text-sm border border-card-border rounded-lg px-2.5 outline-none transition-colors cursor-pointer text-muted-foreground hover:text-foreground font-medium"
    >
      {LANGUAGES.filter((l) => !locales || locales.includes(l.code)).map((l) => (
        <option key={l.code} value={l.code} className="bg-card text-foreground">
          {l.label}
        </option>
      ))}
    </select>
  );
}

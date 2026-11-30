import { defaultLocale, isLocale, messages, type Locale } from "@mekteb/i18n";

/**
 * Server-side translation for notifications delivered outside a request —
 * push and email. There is no next-intl request context in a cron, so this
 * reads the shared catalogue directly.
 *
 * Kept out of `notification-text.ts` on purpose: that module also runs in
 * the browser, and importing the whole four-locale catalogue there would
 * ship every language to every client.
 */

export type Translate = (key: string, values?: Record<string, string | number>) => string;

export function translatorFor(locale: Locale, namespace: string): Translate {
  const ns = (messages[locale][namespace] ?? {}) as Record<string, string>;
  return (key, values) => {
    let text = ns[key];
    if (!text) return key;
    for (const [k, v] of Object.entries(values ?? {})) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
    return text;
  };
}

/** First value that is a supported locale, else the default. */
export function resolveLocale(...candidates: (string | null | undefined)[]): Locale {
  for (const value of candidates) {
    if (value && isLocale(value)) return value;
  }
  return defaultLocale;
}

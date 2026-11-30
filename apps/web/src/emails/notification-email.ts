import { ctaButton, emailLayout, escapeHtml, textToHtml } from "./layout";

/**
 * One notification as an email, already in the reader's language: the
 * caller renders `title`/`body` with `notificationText` (the same renderer
 * the inbox and push use) and picks the button label.
 */
export function notificationEmailHtml(args: {
  lang: string;
  title: string;
  body: string;
  ctaLabel: string;
  url: string;
  footerLines: string[];
}): string {
  const content =
    textToHtml(args.body, "margin:0 0 16px;font-size:15px;color:#4b5563;line-height:1.6") +
    `<div style="height:8px"></div>` +
    ctaButton(args.url, args.ctaLabel);
  const footer = args.footerLines
    .map((line) => `<p style="margin:0 0 4px">${escapeHtml(line)}</p>`)
    .join("");
  return emailLayout({ lang: args.lang, title: args.title, contentHtml: content, footerHtml: footer });
}

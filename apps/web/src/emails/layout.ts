/**
 * Shared HTML shell for transactional emails.
 *
 * Plain strings, not React: Resend renders a `react:` payload through
 * `@react-email/render`, which this app does not ship, and route handlers
 * run in the server-component layer where `react-dom/server` is off limits.
 * Every value interpolated here goes through `escapeHtml`.
 */

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Plain text → paragraphs; single newlines become line breaks. */
export function textToHtml(text: string, style: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${style}">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function ctaButton(url: string, label: string): string {
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr><td align="center">
<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 28px;background:#1d4ed8;color:#fff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:600">${escapeHtml(label)}</a>
</td></tr></table>`;
}

export function emailLayout(args: {
  lang: string;
  title: string;
  /** Already-escaped HTML. */
  contentHtml: string;
  /** Already-escaped HTML. */
  footerHtml: string;
}): string {
  return `<!doctype html>
<html lang="${escapeHtml(args.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(args.title)}</title></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:system-ui,-apple-system,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:560px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="padding:32px 40px">
<h1 style="margin:0 0 16px;font-size:20px;color:#111827">${escapeHtml(args.title)}</h1>
${args.contentHtml}
</td></tr>
<tr><td style="padding:16px 40px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center">
${args.footerHtml}
</td></tr>
</table>
</body></html>`;
}

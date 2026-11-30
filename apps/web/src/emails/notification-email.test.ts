import { describe, expect, it } from "vitest";

import { notificationEmailHtml } from "./notification-email";

const base = {
  lang: "bs",
  title: "Nova zadaća: Sura Al-Fatiha",
  body: "Prvi red\nDrugi red\n\nNovi odlomak",
  ctaLabel: "Pogledaj zadaću",
  url: "https://mekteb.de/bs/notifications",
  footerLines: ["Poslao Mekteb za Al-Nour."],
};

describe("notificationEmailHtml", () => {
  it("writes the reader's language and the localized button", () => {
    const html = notificationEmailHtml(base);
    expect(html).toContain('<html lang="bs">');
    expect(html).toContain(">Pogledaj zadaću</a>");
    expect(html).toContain('href="https://mekteb.de/bs/notifications"');
  });

  it("keeps paragraphs and line breaks from the body", () => {
    const html = notificationEmailHtml(base);
    expect(html).toContain("Prvi red<br>Drugi red</p>");
    expect(html).toContain(">Novi odlomak</p>");
  });

  // Subjects and bodies carry user-written text (announcement titles,
  // homework names, thread subjects).
  it("escapes HTML in every interpolated value", () => {
    const html = notificationEmailHtml({
      ...base,
      title: "<script>alert(1)</script>",
      body: '<img src=x onerror="alert(1)">',
      footerLines: ["<b>Mosque</b>"],
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>Mosque</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});

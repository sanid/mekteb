import { emailLayout, escapeHtml } from "./layout";

/** Cover email for a personal data export (Art. 15 GDPR); the export is attached. */
export function gdprExportEmailHtml(props: { mosqueName: string }): string {
  const p = "color:#374151;line-height:1.6;font-size:14px";
  const content = `<p style="${p}">Sie haben eine Kopie Ihrer persönlichen Daten von <strong>${escapeHtml(props.mosqueName)}</strong> auf Mekteb angefordert.</p>
<p style="${p}">Ihre vollständigen Daten sind dieser E-Mail als <code>mekteb-export.html</code> beigefügt. Öffnen Sie die Datei in einem beliebigen Browser, um Ihre Daten als formatiertes, lesbares Dokument anzuzeigen. Bitte behandeln Sie diese Datei vertraulich — sie enthält persönliche Informationen über Sie und, falls Sie Elternteil sind, über Ihre Kinder.</p>
<p style="color:#6b7280;font-size:13px;margin-top:24px">Falls Sie diesen Export nicht angefordert haben, kontaktieren Sie bitte umgehend Ihren Moschee-Administrator und ändern Sie Ihr Passwort.</p>`;
  return emailLayout({
    lang: "de",
    title: "Ihr Datenexport",
    contentHtml: content,
    footerHtml: "Dieser Export wurde gemäß Art. 15 DSGVO erstellt.",
  });
}

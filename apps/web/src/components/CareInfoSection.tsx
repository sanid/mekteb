import { getLocale, getTranslations } from "next-intl/server";
import { HeartPulse, Phone } from "lucide-react";

import { ActionForm } from "@/components/ActionForm";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { saveCareInfo } from "@/lib/care-info";
import type { CareInfo } from "@/lib/care-info-data";

const field = "w-full rounded-lg border border-card-border bg-background px-3 py-2 text-sm";

/**
 * Emergency contacts, allergies/medical notes and photo consent for one
 * student. `editable` renders the form (parents, admins); otherwise a
 * read-only summary (teachers).
 */
export async function CareInfoSection({
  studentId,
  info,
  editable,
}: {
  studentId: string;
  info: CareInfo | null;
  editable: boolean;
}) {
  const t = await getTranslations("Admin");
  const locale = await getLocale();
  const contacts = info?.emergency_contacts ?? [];

  const consentLabel =
    info?.photo_consent === true ? t("careConsentYes") : info?.photo_consent === false ? t("careConsentNo") : t("careConsentUnset");

  const heading = (
    <div>
      <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
        <HeartPulse className="h-4 w-4 text-muted" />
        {t("careTitle")}
      </h2>
      <p className="text-sm text-muted">{editable ? t("careHintEdit") : t("careHintRead")}</p>
    </div>
  );

  if (!editable) {
    return (
      <section className="space-y-3">
        {heading}
        <div className="space-y-2 rounded-xl border border-card-border bg-card p-4 text-sm">
          {info?.allergies ? (
            <p><span className="font-medium text-danger-fg">{t("careAllergies")}:</span> {info.allergies}</p>
          ) : null}
          {info?.medical_notes ? (
            <p className="whitespace-pre-wrap"><span className="font-medium">{t("careMedical")}:</span> {info.medical_notes}</p>
          ) : null}
          {contacts.map((c, i) => (
            <p key={i} className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-muted" />
              <span>{c.name}{c.relation ? ` (${c.relation})` : ""}</span>
              {c.phone ? <a href={`tel:${c.phone}`} className="text-accent hover:underline">{c.phone}</a> : null}
            </p>
          ))}
          <p className="text-muted">{t("carePhotoConsent")}: {consentLabel}</p>
          {!info ? <p className="text-muted">{t("careEmpty")}</p> : null}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      {heading}
      <ActionForm
        action={saveCareInfo.bind(null, studentId)}
        successMessage={t("careSaved")}
        resetOnSuccess={false}
        className="space-y-4 rounded-xl border border-card-border bg-card p-4"
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t("careEmergencyContacts")}</legend>
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input name={`contact_name_${i}`} defaultValue={contacts[i]?.name ?? ""} placeholder={t("careContactName")} maxLength={100} className={field} />
              <input name={`contact_relation_${i}`} defaultValue={contacts[i]?.relation ?? ""} placeholder={t("careContactRelation")} maxLength={50} className={field} />
              <input name={`contact_phone_${i}`} type="tel" defaultValue={contacts[i]?.phone ?? ""} placeholder={t("careContactPhone")} maxLength={40} className={field} />
            </div>
          ))}
        </fieldset>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t("careAllergies")}</span>
          <input name="allergies" defaultValue={info?.allergies ?? ""} maxLength={500} className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t("careMedical")}</span>
          <textarea name="medical_notes" defaultValue={info?.medical_notes ?? ""} maxLength={1000} rows={3} className={field} />
        </label>
        <fieldset className="space-y-1 text-sm">
          <legend className="font-medium">{t("carePhotoConsent")}</legend>
          <p className="text-xs text-muted">{t("carePhotoConsentHint")}</p>
          <div className="flex flex-wrap gap-4 pt-1">
            {(["yes", "no", ""] as const).map((v) => (
              <label key={v || "unset"} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="photo_consent"
                  value={v}
                  defaultChecked={(info?.photo_consent === true ? "yes" : info?.photo_consent === false ? "no" : "") === v}
                  className="accent-accent"
                />
                {v === "yes" ? t("careConsentYes") : v === "no" ? t("careConsentNo") : t("careConsentUnset")}
              </label>
            ))}
          </div>
          {info?.photo_consent_set_at ? (
            <p className="text-xs text-muted">
              {t("careConsentSetAt", { date: formatDate(info.photo_consent_set_at, locale, { day: "numeric", month: "long", year: "numeric" }) })}
            </p>
          ) : null}
        </fieldset>
        <button type="submit" className={buttonVariants({ size: "sm" })}>{t("save")}</button>
      </ActionForm>
    </section>
  );
}

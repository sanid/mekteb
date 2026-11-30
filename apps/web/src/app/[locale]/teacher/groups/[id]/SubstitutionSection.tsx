import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRightLeft } from "lucide-react";

import { ActionForm } from "@/components/ActionForm";
import { Button } from "@/components/ui/button";
import { listCard } from "@/components/ui/surfaces";
import { selectCls } from "@/components/FormField";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSubstitutionPanel } from "@/lib/substitutions";

import { endSubstitution, handOverGroup } from "./actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * "Hand over this group": current and upcoming substitutes, and a form to add
 * one. Rendered for the group's regular teachers only. Reads colleagues and
 * links with the service role (teachers cannot list each other under RLS),
 * scoped to this mosque and group.
 */
export async function SubstitutionSection({
  groupId,
  mosqueId,
  teacherProfileId,
}: {
  groupId: string;
  mosqueId: string;
  teacherProfileId: string;
}) {
  const t = await getTranslations("Teacher");
  const locale = await getLocale();
  const today = new Date().toISOString().slice(0, 10);
  const { substitutions, candidates } = await loadSubstitutionPanel(
    createAdminClient(),
    { mosqueId, teacherProfileId },
    groupId,
    today,
  );
  const day = (d: string) => formatDate(d, locale, { day: "numeric", month: "short" });

  return (
    <section className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <ArrowRightLeft className="h-4 w-4 text-muted" />
          {t("handoverTitle")}
        </h2>
        <p className="text-sm text-muted">{t("handoverHint")}</p>
      </div>
      {substitutions.length > 0 ? (
        <ul className={listCard}>
          {substitutions.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0 text-sm">
                <div className="font-medium">{l.teacherName}</div>
                <div className="text-xs text-muted">
                  {day(l.from)} – {day(l.until)}
                  {l.note ? ` · ${l.note}` : ""}
                </div>
              </div>
              <ActionForm action={endSubstitution.bind(null, groupId, l.id)} successMessage={t("handoverEnded")}>
                <Button type="submit" variant="outline" size="sm">{t("handoverEnd")}</Button>
              </ActionForm>
            </li>
          ))}
        </ul>
      ) : null}
      {candidates.length > 0 ? (
        <ActionForm
          action={handOverGroup.bind(null, groupId)}
          successMessage={t("handoverSaved")}
          className="space-y-3 rounded-xl border border-card-border bg-card p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-sm sm:col-span-3">
              <span className="font-medium">{t("handoverTo")}</span>
              <select name="teacher_profile_id" required className={selectCls}>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">{t("handoverFrom")}</span>
              <Input type="date" name="from" required defaultValue={today} />
            </label>
            <label className="block text-sm">
              <span className="font-medium">{t("handoverUntil")}</span>
              <Input type="date" name="until" required />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium">{t("handoverNote")}</span>
            <Textarea name="note" rows={2} maxLength={1000} placeholder={t("handoverNotePlaceholder")} />
          </label>
          <Button type="submit" size="sm">{t("handoverSubmit")}</Button>
        </ActionForm>
      ) : null}
    </section>
  );
}

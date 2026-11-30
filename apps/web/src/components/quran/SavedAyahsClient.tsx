"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bookmark, BookmarkX, Loader2, StickyNote } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/routing";
import { useSavedAyahs } from "@/hooks/use-saved-ayahs";
import { PageHeader } from "@/components/PageHeader";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
export function SavedAyahsClient({ basePath }: { basePath: string }) {
  const t = useTranslations("Quran");
  const { saved, hydrated, removeAyah, updateNote } = useSavedAyahs();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        icon={<Bookmark className="h-5 w-5" />}
        title={t("savedAyahs")}
        breadcrumbs={[{ href: basePath, label: t("title") }, { label: t("savedAyahs") }]}
      />

      {saved.length === 0 ? (
        <p className="text-sm text-muted">{t("noSaved")}</p>
      ) : (
        <div className="space-y-3">
          {saved.map((ayah) => {
            const key = `${ayah.surahNumber}:${ayah.ayahNumber}`;
            return (
              <div key={key} className="rounded-xl border border-card-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`${basePath}/${ayah.surahNumber}#ayah-${ayah.ayahNumber}`}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {ayah.surahName} · {t("ayah")} {ayah.ayahNumber}
                  </Link>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      onClick={() => {
                        setEditing(key);
                        setDraft(ayah.note ?? "");
                      }}
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted"
                      title={t("addNote")}
                    >
                      <StickyNote className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      onClick={() => removeAyah(ayah.surahNumber, ayah.ayahNumber)}
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted hover:bg-danger-subtle hover:text-danger-fg"
                      title={t("removeSaved")}
                    >
                      <BookmarkX className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <p className="text-right text-lg leading-relaxed font-arabic" dir="rtl" lang="ar">
                  {ayah.arabicText}
                </p>
                {ayah.translationText && (
                  <p className="text-sm text-muted leading-relaxed border-t border-card-border pt-2">{ayah.translationText}</p>
                )}

                {editing === key ? (
                  <div className="space-y-2 border-t border-card-border pt-2">
                    <Textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={3}
                      placeholder={t("notePlaceholder")}
                      className="resize-none"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={async () => {
                          await updateNote(ayah.surahNumber, ayah.ayahNumber, draft);
                          setEditing(null);
                          toast.success(t("noteSaved"));
                        }}
                        size="sm"
                      >
                        {t("saveNote")}
                      </Button>
                      <Button
                        type="button"
                        onClick={() => setEditing(null)}
                        variant="outline"
                        size="sm"
                      >
                        {t("cancel")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  ayah.note && (
                    <div className="flex items-start gap-2 rounded-lg bg-accent-subtle/40 px-3 py-2 text-xs text-foreground/80 border-t border-card-border">
                      <StickyNote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-accent" />
                      <span className="whitespace-pre-wrap">{ayah.note}</span>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

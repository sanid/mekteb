"use client";

import { BookOpen, Bookmark, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/routing";
import type { SurahMeta } from "@/lib/quran-api";
import { PageHeader } from "@/components/PageHeader";
import { buttonVariants } from "@/components/ui/button";

export function SurahList({
  surahs,
  labels,
  basePath,
  overviewLabel,
}: {
  surahs: SurahMeta[];
  labels: {
    title: string;
    meccan: string;
    median: string;
    verses: string;
    saved: string;
  };
  /** The portal's Quran route, e.g. "/teacher/quran". */
  basePath: string;
  overviewLabel: string;
}) {
  const portalHome = basePath.replace(/\/quran$/, "");
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        icon={<BookOpen className="h-5 w-5" />}
        title={labels.title}
        breadcrumbs={[{ href: portalHome, label: overviewLabel }, { label: labels.title }]}
        actions={
          <Link href={`${basePath}/saved`} className={buttonVariants({ variant: "outline" })}>
            <Bookmark className="h-4 w-4" />
            {labels.saved}
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {surahs.map((s) => (
          <Link
            key={s.number}
            href={`${basePath}/${s.number}`}
            className="flex items-center gap-3 rounded-xl border border-card-border bg-card px-4 py-3 hover:border-accent/50 hover:bg-accent-subtle transition-colors"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success-fg text-xs font-semibold">
              {s.number}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium truncate">{s.englishName}</span>
                <span className="font-arabic text-sm text-muted truncate" lang="ar" dir="rtl">
                  {s.name}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>
                  {s.numberOfAyahs} {labels.verses}
                </span>
                <span className="rounded-full bg-muted/50 px-1.5 py-0.5 text-[11px]">
                  {s.revelationType === "Meccan" ? labels.meccan : labels.median}
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}

import { getTranslations } from "next-intl/server";
import { fetchSurahList } from "@/lib/quran-api";
import { SurahList } from "@/components/quran/SurahList";
import { requireTeacher } from "@/lib/auth";

export default async function TeacherQuranPage() {
  await requireTeacher();
  const t = await getTranslations("Teacher");
  const tq = await getTranslations("Quran");
  const surahs = await fetchSurahList();

  return (
    <SurahList
      surahs={surahs}
      labels={{
        title: t("quranTitle"),
        meccan: t("quranMeccan"),
        median: t("quranMedinan"),
        verses: t("quranVerses"),
        saved: tq("savedAyahs"),
      }}
      basePath="/teacher/quran"
      overviewLabel={t("overview")}
    />
  );
}

import { createSupabaseAdmin } from "@/app/api/v1/helpers/api-auth";

/**
 * The default curriculum ("Mein Ilmihal / Moj ilmihal") for readers without
 * an account, served by /api/v1/public/library.
 *
 * The content is global (app.default_curriculum, one row), written in German
 * with a Bosnian translation. Lesson and topic ids are the stable source keys
 * ("ilmihal:abdest"), not a mosque's row ids, so links survive re-installs.
 */

type Localised = Partial<Record<string, string>>;

type CurriculumLesson = {
  key: string;
  sort_order: number;
  title: Localised;
  body: Partial<Record<string, unknown[]>>;
};

type CurriculumTopic = {
  key: string;
  sort_order: number;
  title: Localised;
  description?: Localised;
  lessons: CurriculumLesson[];
};

type Curriculum = { key: string; version: number; topics: CurriculumTopic[] };

const BASE_LOCALE = "de";

/** Same for every reader, so shared caches may keep it. */
export const PUBLIC_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

/** The row changes only with a migration, so a short memo is plenty. */
const TTL_MS = 5 * 60_000;
let memo: { value: Curriculum | null; expires: number } | null = null;

async function loadCurriculum(): Promise<Curriculum | null> {
  if (memo && memo.expires > Date.now()) return memo.value;
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.rpc("get_default_curriculum", { p_key: "ilmihal" });
  if (error) throw new Error(error.message);
  const value = data && typeof data === "object" && "topics" in data ? (data as unknown as Curriculum) : null;
  memo = { value, expires: Date.now() + TTL_MS };
  return value;
}

/** The requested language where it exists, else the German original. */
function pick<T>(values: Partial<Record<string, T>> | undefined, locale: string): T | undefined {
  return values?.[locale] ?? values?.[BASE_LOCALE];
}

/** Topics with lesson titles, shaped like GET /student/lessons. */
export async function getPublicLibrary(locale: string) {
  const c = await loadCurriculum();
  if (!c) return null;
  return [...c.topics]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((t) => ({
      id: t.key,
      title: pick(t.title, locale) ?? "",
      description: pick(t.description, locale) ?? null,
      sortOrder: t.sort_order,
      lessons: [...t.lessons]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((l) => ({ id: l.key, title: pick(l.title, locale) ?? "", sortOrder: l.sort_order })),
    }));
}

/** One lesson, shaped like GET /student/lessons/{id} (no audio uploads or attachments). */
export async function getPublicLibraryLesson(key: string, locale: string) {
  const c = await loadCurriculum();
  for (const t of c?.topics ?? []) {
    const l = t.lessons.find((x) => x.key === key);
    if (!l) continue;
    return {
      id: l.key,
      title: pick(l.title, locale) ?? "",
      body: pick(l.body, locale) ?? [],
      updatedAt: null,
      topic: { id: t.key, title: pick(t.title, locale) ?? "" },
      resources: [],
      audio: [],
    };
  }
  return null;
}

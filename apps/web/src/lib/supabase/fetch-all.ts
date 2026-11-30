/**
 * Supabase (PostgREST `max_rows`, supabase/config.toml) returns at most 1000
 * rows per select and says nothing when it stops there — a mosque-wide list
 * or a year of attendance records is silently cut off. This pages through
 * with `.range()` until a short page.
 *
 * The query must have a total order (end with a unique column such as `id`),
 * or rows can repeat or go missing between pages.
 *
 *   const rows = await fetchAll((from, to) =>
 *     supabase.from("student_profiles").select("id, full_name")
 *       .eq("mosque_id", id).order("full_name").order("id").range(from, to));
 */
const PAGE = 1000;

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

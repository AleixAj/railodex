/**
 * Supabase hands back at most 1000 rows per request. This asks page after page until
 * a short one comes back, for the places that really need every row (exports, totals,
 * statistics). `page` must build a fresh query each time, with a stable order.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  size = 1000,
): Promise<{ data: T[]; error: unknown }> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) return { data: out, error };
    out.push(...(data ?? []));
    if (!data || data.length < size) return { data: out, error: null };
  }
}

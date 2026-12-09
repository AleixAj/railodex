"use server";

import { requireUser } from "@/lib/supabase/server";
import { coverSrc } from "@/lib/photos";

export type SearchHit = {
  type: "item" | "composition" | "wish";
  id: string;
  title: string;
  /** Maker and reference, or what kind of thing it is. */
  detail: string;
  href: string;
  photo?: string;
  kind?: string;
};

/** What the Ctrl+K search finds: pieces, trains and wishes, a few of each. */
export async function globalSearch(raw: string): Promise<SearchHit[]> {
  // Strip characters that mean something inside a PostgREST filter.
  const q = String(raw ?? "")
    .slice(0, 80)
    .replace(/[%,()"\\*]/g, " ")
    .trim();
  if (q.length < 2) return [];
  const { supabase } = await requireUser();
  const like = `"%${q}%"`;
  // A number is also looked up as a DCC address.
  const address = /^\d{1,5}$/.test(q) ? `,dcc_address.eq.${q}` : "";

  const [{ data: items }, { data: trains }, { data: wishes }] = await Promise.all([
    supabase
      .from("items")
      .select("id, kind, name, manufacturer, catalog_ref, road_number, item_photos(path, position)")
      .or(
        `name.ilike.${like},catalog_ref.ilike.${like},road_number.ilike.${like},manufacturer.ilike.${like},railway.ilike.${like}${address}`,
      )
      .order("name")
      .limit(8),
    supabase.from("compositions").select("id, name").ilike("name", `%${q}%`).order("name").limit(4),
    supabase
      .from("wishes")
      .select("id, name, manufacturer, catalog_ref, status")
      .or(`name.ilike.${like},catalog_ref.ilike.${like},manufacturer.ilike.${like}`)
      .order("name")
      .limit(4),
  ]);

  const ref = (m?: string | null, r?: string | null) => [m, r].filter(Boolean).join(" ");
  return [
    ...(items ?? []).map((i) => ({
      type: "item" as const,
      id: i.id,
      title: i.name,
      detail: [ref(i.manufacturer, i.catalog_ref), i.road_number].filter(Boolean).join(" · "),
      href: `/coleccion/${i.id}`,
      photo: coverSrc(i.item_photos),
      kind: i.kind,
    })),
    ...(trains ?? []).map((c) => ({
      type: "composition" as const,
      id: c.id,
      title: c.name,
      detail: "",
      href: `/composiciones/${c.id}`,
    })),
    ...(wishes ?? []).map((w) => ({
      type: "wish" as const,
      id: w.id,
      title: w.name,
      detail: ref(w.manufacturer, w.catalog_ref),
      href: "/deseos",
    })),
  ];
}

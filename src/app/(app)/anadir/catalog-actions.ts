"use server";

import { requireUser } from "@/lib/supabase/server";
import type { Item, ItemDetails } from "@/lib/types";

/** One model from the shared catalogue, ready to drop into the form. */
export type CatalogMatch = {
  id: string;
  label: string;
  sub: string;
  seen: number;
  fields: Partial<Item>;
};

type Row = {
  id: string;
  manufacturer: string;
  catalog_ref: string;
  ean: string | null;
  kind: Item["kind"] | null;
  traction: Item["traction"];
  system: Item["system"];
  scale: string | null;
  epoch: string | null;
  railway: string | null;
  road_number: string | null;
  name: string | null;
  details: ItemDetails;
  seen: number;
};

/**
 * Looks a model up in the catalogue that Railodex builds from everyone's pieces.
 * Instant and free; it only knows models someone has already added.
 */
export async function searchCatalog(query: string): Promise<CatalogMatch[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < 3) return [];
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("catalog_lookup", { q });
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    label: r.name || `${r.manufacturer} ${r.catalog_ref}`,
    sub: [`${r.manufacturer} ${r.catalog_ref}`, r.scale, r.railway, r.epoch ? `Época ${r.epoch}` : null]
      .filter(Boolean)
      .join(" · "),
    seen: r.seen,
    fields: {
      kind: r.kind ?? undefined,
      traction: r.traction,
      system: r.system,
      manufacturer: r.manufacturer,
      catalog_ref: r.catalog_ref,
      scale: r.scale ?? undefined,
      epoch: r.epoch,
      railway: r.railway,
      // The running number and the name belong to that model, so they come too.
      road_number: r.road_number,
      name: r.name ?? undefined,
      details: { ...r.details, ...(r.ean ? { ean: r.ean } : {}) },
    },
  }));
}

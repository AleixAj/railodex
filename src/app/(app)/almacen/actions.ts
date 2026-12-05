"use server";

import { revalidatePath } from "next/cache";
import { getT, tr } from "@/lib/i18n/server";
import { isUuid } from "@/lib/ids";
import { isInside } from "@/lib/locations";
import { hasPro } from "@/lib/plan";
import { requireUser } from "@/lib/supabase/server";
import { fits, parseSlot, slotLocation, WAREHOUSE_MAX, type Warehouse } from "@/lib/warehouse";

export type WarehouseFormState = { error?: string; ok?: number };

const int = (fd: FormData, key: string) => Number.parseInt(String(fd.get(key) ?? ""), 10);

/** Creates the storeroom or changes its size and name. */
export async function saveWarehouse(prev: WarehouseFormState, fd: FormData): Promise<WarehouseFormState> {
  const { supabase, userId } = await requireUser();
  if (!(await hasPro(supabase))) return { error: await tr("El almacén 3D es del plan Pro.") };

  const name =
    String(fd.get("name") ?? "")
      .trim()
      .slice(0, 60) || (await tr("Almacén"));
  const size = { racks: int(fd, "racks"), bays: int(fd, "bays"), levels: int(fd, "levels") };
  for (const key of ["racks", "bays", "levels"] as const) {
    const n = size[key];
    if (!Number.isInteger(n) || n < 1 || n > WAREHOUSE_MAX[key])
      return { error: await tr("Revisa los números: entre 1 y el máximo de cada uno.") };
  }

  const { data: old } = await supabase.from("warehouses").select("name").maybeSingle();

  // Making it smaller can't leave pieces on shelves that no longer exist.
  const { data: placed } = await supabase
    .from("items")
    .select("shelf_rack, shelf_bay, shelf_level")
    .not("shelf_rack", "is", null);
  const outside = (placed ?? []).filter(
    (p) => !fits({ rack: p.shelf_rack, bay: p.shelf_bay, level: p.shelf_level }, { name, ...size }),
  ).length;
  if (outside > 0)
    return {
      error: await tr(
        outside === 1
          ? "Hay 1 artículo en una balda que desaparecería. Muévelo antes de hacerlo más pequeño."
          : "Hay {n} artículos en baldas que desaparecerían. Muévelos antes de hacerlo más pequeño.",
        { n: outside },
      ),
    };

  const { error } = await supabase.from("warehouses").upsert({ user_id: userId, name, ...size });
  if (error) return { error: await tr("No se ha podido guardar el almacén.") };

  // A new name changes the location text of every piece inside.
  if (old && old.name !== name) await rewriteLocations(old.name, { name, ...size });

  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

/** Puts a piece on a shelf ("A-3-2"), or takes it off with null. */
export async function placeItem(itemId: string, slotKey: string | null): Promise<{ error?: string }> {
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  const { supabase } = await requireUser();
  if (!(await hasPro(supabase))) return { error: await tr("El almacén 3D es del plan Pro.") };

  const [{ data: warehouse }, { data: item }] = await Promise.all([
    supabase.from("warehouses").select("name, racks, bays, levels").maybeSingle<Warehouse>(),
    supabase.from("items").select("location").eq("id", itemId).maybeSingle(),
  ]);
  if (!item) return { error: await tr("No se ha encontrado el artículo.") };
  if (!warehouse) return { error: await tr("Primero crea tu almacén.") };

  let update;
  if (slotKey === null) {
    // Only clear the location text if it was the one written by the storeroom.
    const ours = isInside(item.location, warehouse.name);
    update = { shelf_rack: null, shelf_bay: null, shelf_level: null, ...(ours ? { location: null } : {}) };
  } else {
    const slot = parseSlot(slotKey);
    if (!slot || !fits(slot, warehouse)) return { error: await tr("Esa balda no existe en tu almacén.") };
    const t = await getT();
    update = {
      shelf_rack: slot.rack,
      shelf_bay: slot.bay,
      shelf_level: slot.level,
      location: slotLocation(warehouse.name, slot, t),
    };
  }

  const { error } = await supabase.from("items").update(update).eq("id", itemId);
  if (error) return { error: await tr("No se ha podido guardar.") };
  revalidatePath("/", "layout");
  return {};
}

/** Deletes the storeroom. The pieces stay in the collection, only off the shelves. */
export async function deleteWarehouse(): Promise<{ error?: string }> {
  const { supabase } = await requireUser();
  const { data: warehouse } = await supabase.from("warehouses").select("name").maybeSingle();
  if (!warehouse) return {};

  const { data: placed } = await supabase.from("items").select("id, location").not("shelf_rack", "is", null);
  const ours = (placed ?? []).filter((p) => isInside(p.location, warehouse.name)).map((p) => p.id);
  const clear = { shelf_rack: null, shelf_bay: null, shelf_level: null };
  const results = await Promise.all([
    supabase.from("items").update(clear).not("shelf_rack", "is", null),
    ours.length ? supabase.from("items").update({ location: null }).in("id", ours) : null,
  ]);
  if (results.some((r) => r?.error)) return { error: await tr("No se ha podido borrar el almacén.") };

  const { error } = await supabase.from("warehouses").delete().not("user_id", "is", null);
  if (error) return { error: await tr("No se ha podido borrar el almacén.") };
  revalidatePath("/", "layout");
  return {};
}

/** After renaming the storeroom, writes the new name into the pieces' location. */
async function rewriteLocations(oldName: string, warehouse: Warehouse) {
  const { supabase } = await requireUser();
  const t = await getT();
  const { data } = await supabase
    .from("items")
    .select("id, location, shelf_rack, shelf_bay, shelf_level")
    .not("shelf_rack", "is", null);
  await Promise.all(
    (data ?? [])
      .filter((p) => isInside(p.location, oldName))
      .map((p) =>
        supabase
          .from("items")
          .update({
            location: slotLocation(warehouse.name, { rack: p.shelf_rack, bay: p.shelf_bay, level: p.shelf_level }, t),
          })
          .eq("id", p.id),
      ),
  );
}

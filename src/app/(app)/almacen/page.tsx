import type { Metadata } from "next";
import { Warehouse as WarehouseIcon } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { coverSrc } from "@/lib/photos";
import { getT } from "@/lib/i18n/server";
import { hasPro } from "@/lib/plan";
import { rowSlot, type ShelfItem, type Warehouse } from "@/lib/warehouse";
import type { Kind } from "@/lib/catalog";
import { Card } from "@/components/ui";
import { WarehouseSetup } from "./setup";
import { WarehouseView } from "./view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Almacén 3D") };
}

type Row = {
  id: string;
  name: string;
  kind: Kind;
  scale: string;
  manufacturer: string;
  catalog_ref: string | null;
  location: string | null;
  shelf_rack: number | null;
  shelf_bay: number | null;
  shelf_level: number | null;
  item_photos: { path: string; position: number }[];
};

export default async function AlmacenPage({ searchParams }: PageProps<"/almacen">) {
  const { c, colocar } = await searchParams;
  const { supabase } = await requireUser();
  const t = await getT();

  const title = (
    <div>
      <h1 className="flex items-center gap-3 font-display text-[34px] font-bold tracking-tight">
        {t("Almacén 3D")}
        <span className="rounded-md border border-amb/50 bg-amb2 px-2 py-0.5 font-mono text-[14px] font-semibold tracking-normal text-ambtx">
          PRO
        </span>
      </h1>
      <p className="mt-1 text-fg2">
        {t("Tus estanterías en 3D. Coloca cada artículo en su balda y búscalo para saber dónde está.")}
      </p>
    </div>
  );

  if (!(await hasPro(supabase))) {
    return (
      <div className="flex flex-col gap-5">
        {title}
        <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <WarehouseIcon className="h-10 w-10 text-ln2" strokeWidth={1.25} />
          <p className="text-fg2">{t("El almacén 3D es del plan Pro.")}</p>
        </Card>
      </div>
    );
  }

  const [{ data: warehouse }, { data }] = await Promise.all([
    supabase.from("warehouses").select("name, racks, bays, levels").maybeSingle<Warehouse>(),
    supabase
      .from("items")
      .select(
        "id, name, kind, scale, manufacturer, catalog_ref, location, shelf_rack, shelf_bay, shelf_level, item_photos(path, position)",
      )
      .neq("status", "vendida")
      .order("name"),
  ]);

  if (!warehouse) {
    return (
      <div className="flex flex-col gap-5">
        {title}
        <WarehouseSetup />
      </div>
    );
  }

  const items: ShelfItem[] = ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    scale: r.scale,
    manufacturer: r.manufacturer,
    catalog_ref: r.catalog_ref,
    location: r.location,
    cover: coverSrc(r.item_photos) ?? null,
    slot: rowSlot(r),
  }));

  return (
    <div className="flex flex-col gap-5">
      {title}
      <WarehouseView
        warehouse={warehouse}
        items={items}
        initialSlot={typeof c === "string" ? c : null}
        placingId={typeof colocar === "string" ? colocar : null}
      />
    </div>
  );
}
